"""
LAUDSIS - Image Processing Service
Processes JPG/PNG images to generate FullHD previews and thumbnails
Uses system temp directory for temporary files before upload to Google Drive
"""

import os
import tempfile
from pathlib import Path
from typing import Dict, Optional
from PIL import Image


class ImageProcessor:
    """
    Process image files (JPG, PNG): generate FullHD previews and thumbnails.
    
    Generates:
    - Thumbnail (200px) - for listing/grid view
    - Preview FullHD (1920x1080 or 1080x1920) - for quality viewing in system
    
    Uses system temp directory for temporary files.
    """
    
    # FullHD dimensions
    FULLHD_WIDTH = 1920
    FULLHD_HEIGHT = 1080
    
    # Thumbnail size
    THUMBNAIL_SIZE = 200
    
    def process(self, file_path: str, laudo_id: int) -> Dict:
        """
        Process an image file:
        1. Generate preview PNG (FullHD quality)
        2. Generate thumbnail JPEG (200px)
        
        Returns dict with generated file paths (temp files).
        """
        img_path = Path(file_path)
        
        if not img_path.exists():
            raise FileNotFoundError(f"Image file not found: {file_path}")
        
        # Open image
        image = Image.open(str(img_path))
        
        # Convert RGBA to RGB if needed (PNG with transparency)
        if image.mode == 'RGBA':
            # Create white background
            background = Image.new('RGB', image.size, (255, 255, 255))
            background.paste(image, mask=image.split()[3])  # Use alpha channel as mask
            image = background
        elif image.mode not in ['RGB', 'L']:
            image = image.convert('RGB')
        
        base_name = img_path.stem
        
        # Generate FullHD quality preview (PNG) in temp dir
        preview_path = self._generate_fullhd_preview(image, base_name)
        
        # Generate thumbnail (JPEG, 200px) in temp dir
        thumb_path = self._generate_thumbnail(image, base_name)
        
        return {
            "preview_path": str(preview_path) if preview_path else None,
            "thumbnail_path": str(thumb_path) if thumb_path else None,
        }
    
    def _generate_fullhd_preview(self, image: Image.Image, base_name: str) -> Optional[str]:
        """
        Generate FullHD quality PNG preview from image.
        
        - Portrait images: 1080x1920
        - Landscape images: 1920x1080
        
        Uses PNG format for better quality.
        Returns path to temp file.
        """
        try:
            # Make a copy to avoid modifying original
            img = image.copy()
            
            # Determine orientation and target size
            width, height = img.size
            is_portrait = height > width
            
            if is_portrait:
                # Portrait: target 1080x1920
                target_width = self.FULLHD_HEIGHT  # 1080
                target_height = self.FULLHD_WIDTH   # 1920
            else:
                # Landscape: target 1920x1080
                target_width = self.FULLHD_WIDTH   # 1920
                target_height = self.FULLHD_HEIGHT  # 1080
            
            # Calculate resize maintaining aspect ratio
            width_ratio = target_width / width
            height_ratio = target_height / height
            
            # Use the smaller ratio to fit within target dimensions
            ratio = min(width_ratio, height_ratio)
            
            new_width = int(width * ratio)
            new_height = int(height * ratio)
            
            # Resize with high quality
            img = img.resize((new_width, new_height), Image.Resampling.LANCZOS)
            
            # Create temp file for preview
            fd, temp_path = tempfile.mkstemp(suffix='.png', prefix=f'{base_name}_preview_')
            os.close(fd)
            
            # Ensure RGB mode for PNG
            if img.mode == 'L':
                img = img.convert('RGB')
            
            # Save as PNG for best quality
            img.save(temp_path, 'PNG', optimize=True)
            
            return temp_path
            
        except Exception as e:
            print(f"Error generating FullHD preview: {e}")
            return None
    
    def _generate_thumbnail(self, image: Image.Image, base_name: str) -> Optional[str]:
        """
        Generate small thumbnail (200px) for listing/grid view.
        Uses JPEG for smaller file size.
        Returns path to temp file.
        """
        try:
            # Make a copy to avoid modifying original
            img = image.copy()
            
            # Resize maintaining aspect ratio
            width, height = img.size
            if width > height:
                new_width = self.THUMBNAIL_SIZE
                new_height = int(height * self.THUMBNAIL_SIZE / width)
            else:
                new_height = self.THUMBNAIL_SIZE
                new_width = int(width * self.THUMBNAIL_SIZE / height)
            
            img = img.resize((new_width, new_height), Image.Resampling.LANCZOS)
            
            # Create temp file for thumbnail
            fd, temp_path = tempfile.mkstemp(suffix='.jpg', prefix=f'{base_name}_thumb_')
            os.close(fd)
            
            # Ensure RGB mode for JPEG
            if img.mode != 'RGB':
                img = img.convert('RGB')
            
            # Save as JPEG
            img.save(temp_path, 'JPEG', quality=85)
            
            return temp_path
            
        except Exception as e:
            print(f"Error generating thumbnail: {e}")
            return None
