"""
LAUDSIS - DICOM Processing Service
Uses pydicom for DICOM file processing
"""

import os
import subprocess
import tempfile
from pathlib import Path
from typing import Dict, Optional
import pydicom
from PIL import Image
import numpy as np


class DicomProcessor:
    """
    Process DICOM files: extract metadata, generate optimized previews.
    
    Generates:
    - Thumbnail (200px) - WebP format for listing/grid view
    - Preview HD (1280x720) - WebP format for viewing (NO patient data)
    
    Optimizations:
    - WebP format (30% smaller than PNG/JPEG)
    - Reduced resolution (faster loading)
    - No DICOM metadata in generated images (privacy)
    
    Respects PhotometricInterpretation for correct color rendering:
    - MONOCHROME1: White = minimum (inverted)
    - MONOCHROME2: Black = minimum (standard X-ray)
    
    Uses system temp directory for temporary files before upload to Google Drive.
    """
    
    # HD dimensions (reduced from FullHD for faster loading)
    PREVIEW_WIDTH = 1280
    PREVIEW_HEIGHT = 720
    
    # Thumbnail size
    THUMBNAIL_SIZE = 200
    
    # Quality settings
    PREVIEW_QUALITY = 80
    THUMBNAIL_QUALITY = 75
    
    def process(self, file_path: str, laudo_id: int) -> Dict:
        """
        Process a DICOM file:
        1. Extract metadata
        2. Generate preview WebP (HD quality, NO patient data)
        3. Generate thumbnail WebP (200px)
        
        Returns dict with metadata and generated file paths.
        Files are created in system temp directory.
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
            base_name = dcm_path.stem
            
            # Generate HD quality preview (WebP) in temp dir
            preview_path = self._generate_preview(ds, base_name)
            
            # Generate thumbnail (WebP, 200px) in temp dir
            thumb_path = self._generate_thumbnail(ds, base_name)
        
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
            "photometric_interpretation": safe_get("PhotometricInterpretation"),
        }
    
    def _normalize_pixel_array(self, ds: pydicom.Dataset) -> np.ndarray:
        """
        Normalize DICOM pixel array to 8-bit grayscale.
        Applies window/level if available for optimal contrast.
        Respects PhotometricInterpretation for correct rendering.
        """
        pixel_array = ds.pixel_array.astype(float)
        
        # Apply window/level if available
        if hasattr(ds, 'WindowCenter') and hasattr(ds, 'WindowWidth'):
            window_center = float(ds.WindowCenter[0] if hasattr(ds.WindowCenter, '__iter__') else ds.WindowCenter)
            window_width = float(ds.WindowWidth[0] if hasattr(ds.WindowWidth, '__iter__') else ds.WindowWidth)
            
            low = window_center - window_width / 2
            high = window_center + window_width / 2
            
            pixel_array = np.clip(pixel_array, low, high)
            pixel_array = ((pixel_array - low) / (high - low) * 255)
        else:
            # Simple normalization
            pixel_min = pixel_array.min()
            pixel_max = pixel_array.max()
            if pixel_max > pixel_min:
                pixel_array = ((pixel_array - pixel_min) / (pixel_max - pixel_min) * 255)
            else:
                pixel_array = np.zeros_like(pixel_array)
        
        result = pixel_array.astype(np.uint8)
        
        # Check PhotometricInterpretation
        # MONOCHROME1: White = minimum values (need to invert for standard X-ray look)
        # MONOCHROME2: Black = minimum values (standard, no inversion needed)
        photometric = getattr(ds, 'PhotometricInterpretation', 'MONOCHROME2')
        
        if photometric == 'MONOCHROME1':
            # Invert to get standard X-ray appearance (black background, white bones)
            result = 255 - result
        
        return result
    
    def _generate_preview(self, ds: pydicom.Dataset, base_name: str) -> Optional[str]:
        """
        Generate HD quality WebP preview from DICOM.
        
        - Portrait images: 720x1280
        - Landscape images: 1280x720
        
        Uses WebP format for optimal quality/size ratio.
        NO DICOM metadata in output (pure pixel data only).
        Returns path to temp file.
        """
        try:
            pixel_array = self._normalize_pixel_array(ds)
            
            # Convert to PIL Image
            if len(pixel_array.shape) == 2:
                image = Image.fromarray(pixel_array, mode='L')
            else:
                image = Image.fromarray(pixel_array)
            
            # Determine orientation and target size
            width, height = image.size
            is_portrait = height > width
            
            if is_portrait:
                # Portrait: target 720x1280
                target_width = self.PREVIEW_HEIGHT  # 720
                target_height = self.PREVIEW_WIDTH   # 1280
            else:
                # Landscape: target 1280x720
                target_width = self.PREVIEW_WIDTH   # 1280
                target_height = self.PREVIEW_HEIGHT  # 720
            
            # Calculate resize maintaining aspect ratio
            width_ratio = target_width / width
            height_ratio = target_height / height
            
            # Use the smaller ratio to fit within target dimensions
            ratio = min(width_ratio, height_ratio)
            
            new_width = int(width * ratio)
            new_height = int(height * ratio)
            
            # Resize with high quality
            image = image.resize((new_width, new_height), Image.Resampling.LANCZOS)
            
            # Create temp file for preview
            fd, temp_path = tempfile.mkstemp(suffix='.webp', prefix=f'{base_name}_preview_')
            os.close(fd)
            
            # Convert to RGB for WebP (grayscale works but RGB is more compatible)
            if image.mode == 'L':
                image = image.convert('RGB')
            elif image.mode != 'RGB':
                image = image.convert('RGB')
            
            # Save as WebP (no EXIF/DICOM metadata, pure pixels)
            image.save(temp_path, 'WEBP', quality=self.PREVIEW_QUALITY, method=6)
            
            return temp_path
            
        except Exception as e:
            print(f"Error generating preview: {e}")
            return None
    
    def _generate_thumbnail(self, ds: pydicom.Dataset, base_name: str) -> Optional[str]:
        """
        Generate small thumbnail (200px) for listing/grid view.
        Uses WebP for optimal file size.
        Returns path to temp file.
        """
        try:
            pixel_array = self._normalize_pixel_array(ds)
            
            # Convert to PIL Image
            if len(pixel_array.shape) == 2:
                image = Image.fromarray(pixel_array, mode='L')
            else:
                image = Image.fromarray(pixel_array)
            
            # Resize maintaining aspect ratio
            width, height = image.size
            if width > height:
                new_width = self.THUMBNAIL_SIZE
                new_height = int(height * self.THUMBNAIL_SIZE / width)
            else:
                new_height = self.THUMBNAIL_SIZE
                new_width = int(width * self.THUMBNAIL_SIZE / height)
            
            image = image.resize((new_width, new_height), Image.Resampling.LANCZOS)
            
            # Create temp file for thumbnail
            fd, temp_path = tempfile.mkstemp(suffix='.webp', prefix=f'{base_name}_thumb_')
            os.close(fd)
            
            # Convert to RGB for WebP
            if image.mode != 'RGB':
                image = image.convert('RGB')
            
            # Save as WebP (no metadata)
            image.save(temp_path, 'WEBP', quality=self.THUMBNAIL_QUALITY, method=6)
            
            return temp_path
            
        except Exception as e:
            print(f"Error generating thumbnail: {e}")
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
