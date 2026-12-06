import io
import json
from dataclasses import dataclass
from pathlib import Path
from typing import Optional

from app.core.config import get_settings
from app.core.logging_utils import get_safe_logger

logger = get_safe_logger(__name__)
settings = get_settings()


@dataclass
class StoredResumeArtifact:
    storage_provider: str  # "google_drive" | "local_vault"
    drive_file_id: Optional[str]
    drive_web_view_link: Optional[str]
    local_file_path: Optional[str]


class GoogleDriveStorageService:
    """
    Integrates Google Drive API for dedicated private resume PDF storage.
    Falls back cleanly to an isolated local vault when Google Drive is disabled
    or service account credentials are not configured.
    """

    SCOPES = ["https://www.googleapis.com/auth/drive.file"]

    def __init__(self) -> None:
        self._drive_service = None
        self._resolved_folder_id: Optional[str] = settings.GOOGLE_DRIVE_FOLDER_ID or None

    def is_configured(self) -> bool:
        if not settings.GOOGLE_DRIVE_ENABLED:
            return False
        if (settings.GOOGLE_DRIVE_CREDENTIALS_JSON or "").strip():
            return True
        creds_path = settings.GOOGLE_DRIVE_CREDENTIALS_FILE
        return bool(creds_path and Path(creds_path).is_file())

    def _get_service(self):
        if self._drive_service is not None:
            return self._drive_service

        from google.oauth2.service_account import Credentials
        from googleapiclient.discovery import build

        raw_json = (settings.GOOGLE_DRIVE_CREDENTIALS_JSON or "").strip()
        if raw_json:
            info = json.loads(raw_json)
            creds = Credentials.from_service_account_info(info, scopes=self.SCOPES)
        else:
            creds = Credentials.from_service_account_file(
                settings.GOOGLE_DRIVE_CREDENTIALS_FILE,
                scopes=self.SCOPES,
            )
        self._drive_service = build("drive", "v3", credentials=creds, cache_discovery=False)
        return self._drive_service

    def ensure_private_folder(self) -> str:
        """Return configured folder ID or locate/create a dedicated private resume folder."""
        if self._resolved_folder_id:
            return self._resolved_folder_id

        service = self._get_service()
        folder_name = settings.GOOGLE_DRIVE_FOLDER_NAME
        query = (
            f"name='{folder_name}' and "
            "mimeType='application/vnd.google-apps.folder' and trashed=false"
        )
        response = (
            service.files()
            .list(q=query, spaces="drive", fields="files(id, name)", pageSize=1)
            .execute()
        )
        files = response.get("files", [])
        if files:
            self._resolved_folder_id = files[0]["id"]
            return self._resolved_folder_id

        folder_metadata = {
            "name": folder_name,
            "mimeType": "application/vnd.google-apps.folder",
        }
        created = service.files().create(body=folder_metadata, fields="id").execute()
        self._resolved_folder_id = created["id"]
        logger.info("Created private Google Drive resume folder (id=%s)", self._resolved_folder_id)
        return self._resolved_folder_id

    def upload_pdf(self, filename: str, file_bytes: bytes, file_hash: str) -> StoredResumeArtifact:
        """Upload resume PDF privately to Google Drive (and/or private local vault)."""
        safe_name = f"{file_hash[:12]}_{Path(filename).name}"
        local_path = settings.local_vault_path / safe_name

        if self.is_configured():
            try:
                from googleapiclient.http import MediaIoBaseUpload

                service = self._get_service()
                folder_id = self.ensure_private_folder()

                file_metadata = {
                    "name": safe_name,
                    "parents": [folder_id],
                    "description": f"TalentLens private resume artifact sha256={file_hash}",
                }
                media = MediaIoBaseUpload(
                    io.BytesIO(file_bytes),
                    mimetype="application/pdf",
                    resumable=True,
                )
                uploaded = (
                    service.files()
                    .create(
                        body=file_metadata,
                        media_body=media,
                        fields="id, webViewLink",
                    )
                    .execute()
                )
                # Keep local encrypted/private backup copy as well for fast extraction/streaming fallback
                local_path.write_bytes(file_bytes)
                return StoredResumeArtifact(
                    storage_provider="google_drive",
                    drive_file_id=uploaded.get("id"),
                    drive_web_view_link=uploaded.get("webViewLink"),
                    local_file_path=str(local_path),
                )
            except Exception as exc:
                logger.error("Google Drive upload failed (%s); falling back to local vault.", type(exc).__name__)

        local_path.write_bytes(file_bytes)
        return StoredResumeArtifact(
            storage_provider="local_vault",
            drive_file_id=None,
            drive_web_view_link=None,
            local_file_path=str(local_path),
        )

    def download_pdf(self, drive_file_id: Optional[str], local_file_path: Optional[str]) -> Optional[bytes]:
        """Download resume bytes for an authorized recruiter from Drive or local vault."""
        if drive_file_id and self.is_configured():
            try:
                from googleapiclient.http import MediaIoBaseDownload

                service = self._get_service()
                request = service.files().get_media(fileId=drive_file_id)
                buffer = io.BytesIO()
                downloader = MediaIoBaseDownload(buffer, request)
                done = False
                while not done:
                    _, done = downloader.next_chunk()
                return buffer.getvalue()
            except Exception as exc:
                logger.error("Google Drive download failed (%s); trying local backup.", type(exc).__name__)

        if local_file_path:
            path = Path(local_file_path)
            if path.is_file():
                return path.read_bytes()

        return None


drive_storage_service = GoogleDriveStorageService()
