"""
LAUDSIS - DICOM Processing Service
Uses pydicom and dcmtk for DICOM file processing
"""

import os
import subprocess
from pathlib import Path
from typing import Dict, Optional
import pydicom
from PIL import Image
import numpy as np

from app.core.config import settings


class DicomProcessor:
    """Process DICOM files: extract metadata, generate previews."""
    
    def __init__(self):
        self.base_path = Path(settings.STORAGE_LOCAL_PATH)
    
    def process(self, file_path: str, laudo_id: int) -> Dict:
        """
        Process a DICOM file:
        1. Extract metadata
        2. Generate preview image (800px)
        3. Generate thumbnail (200px)
        
        Returns dict with metadata and generated file paths.
        """
        dcm_path = Path(file_path)
        
        if not dcm_path.exists():
            raise FileNotFoundError(f"DICOM file not found: {file_path}")
        
        # Read DICOM
        ds = pydicom.dcmread(str(dcm_path))
        
        # Extract metadata
        metadata = self._extract_metadata(ds)
        
        # Generate images
        preview_path = None
        thumb_path = None
        
        if hasattr(ds, 'pixel_array'):
            output_dir = self.base_path / f"clinic_{laudo_id}" / "previews"
            output_dir.mkdir(parents=True, exist_ok=True)
            
            base_name = dcm_path.stem
            
            preview_path = self._generate_image(ds, output_dir / f"{base_name}_preview.jpg", 800)
            thumb_path = self._generate_image(ds, output_dir / f"{base_name}_thumb.jpg", 200)
        
        return {
            "metadata": metadata,
            "preview_path": str(preview_path) if preview_path else None,
            "thumbnail_path": str(thumb_path) if thumb_path else None,
        }
    
    def _extract_metadata(self, ds: pydicom.Dataset) -> Dict:
        """Extract relevant metadata from DICOM dataset."""
        
        def safe_get(tag, default=""):
            try:
                value = getattr(ds, tag, default)
                if value is None:
                    return default
                return str(value).strip()
            except:
                return default
        
        return {
            # Patient
            "patient_name": safe_get("PatientName"),
            "patient_id": safe_get("PatientID"),
            "patient_birth_date": safe_get("PatientBirthDate"),
            "patient_sex": safe_get("PatientSex"),
            "patient_species": safe_get("PatientSpeciesDescription"),  # Veterinary
            "patient_breed": safe_get("PatientBreedDescription"),  # Veterinary
            
            # Study
            "study_date": safe_get("StudyDate"),
            "study_time": safe_get("StudyTime"),
            "study_description": safe_get("StudyDescription"),
            "accession_number": safe_get("AccessionNumber"),
            
            # Series
            "series_description": safe_get("SeriesDescription"),
            "modality": safe_get("Modality"),
            "body_part": safe_get("BodyPartExamined"),
            
            # Equipment
            "manufacturer": safe_get("Manufacturer"),
            "institution_name": safe_get("InstitutionName"),
            "station_name": safe_get("StationName"),
            
            # Image
            "rows": safe_get("Rows"),
            "columns": safe_get("Columns"),
            "bits_allocated": safe_get("BitsAllocated"),
        }
    
    def _generate_image(self, ds: pydicom.Dataset, output_path: Path, max_size: int) -> Optional[Path]:
        """Generate JPEG image from DICOM pixel data."""
        
        try:
            pixel_array = ds.pixel_array
            
            # Normalize to 8-bit
            if pixel_array.dtype != np.uint8:
                pixel_min = pixel_array.min()
                pixel_max = pixel_array.max()
                if pixel_max > pixel_min:
                    pixel_array = ((pixel_array - pixel_min) / (pixel_max - pixel_min) * 255).astype(np.uint8)
                else:
                    pixel_array = np.zeros_like(pixel_array, dtype=np.uint8)
            
            # Apply window/level if available
            if hasattr(ds, 'WindowCenter') and hasattr(ds, 'WindowWidth'):
                window_center = float(ds.WindowCenter[0] if hasattr(ds.WindowCenter, '__iter__') else ds.WindowCenter)
                window_width = float(ds.WindowWidth[0] if hasattr(ds.WindowWidth, '__iter__') else ds.WindowWidth)
                
                low = window_center - window_width / 2
                high = window_center + window_width / 2
                
                pixel_array = np.clip(pixel_array, low, high)
                pixel_array = ((pixel_array - low) / (high - low) * 255).astype(np.uint8)
            
            # Convert to PIL Image
            if len(pixel_array.shape) == 2:
                image = Image.fromarray(pixel_array, mode='L')
            else:
                image = Image.fromarray(pixel_array)
            
            # Resize maintaining aspect ratio
            width, height = image.size
            if width > height:
                new_width = max_size
                new_height = int(height * max_size / width)
            else:
                new_height = max_size
                new_width = int(width * max_size / height)
            
            image = image.resize((new_width, new_height), Image.Resampling.LANCZOS)
            
            # Save as JPEG
            if image.mode != 'RGB':
                image = image.convert('RGB')
            
            image.save(str(output_path), 'JPEG', quality=85)
            
            return output_path
            
        except Exception as e:
            print(f"Error generating image: {e}")
            return None
    
    def extract_with_dcmtk(self, file_path: str, output_dir: str) -> Optional[str]:
        """
        Use dcmtk's dcmj2pnm to convert DICOM to image.
        Fallback when pydicom can't handle the pixel data.
        """
        try:
            output_path = Path(output_dir) / f"{Path(file_path).stem}.jpg"
            
            # Run dcmj2pnm
            result = subprocess.run(
                [
                    "dcmj2pnm",
                    "+oj",  # Output JPEG
                    "+Ww", "256", "128",  # Window width/center auto
                    file_path,
                    str(output_path)
                ],
                capture_output=True,
                text=True,
                timeout=60
            )
            
            if result.returncode == 0 and output_path.exists():
                return str(output_path)
            
            return None
            
        except Exception as e:
            print(f"dcmtk error: {e}")
            return None
