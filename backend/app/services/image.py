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
    Process image files (JPG, PNG): generate optimized previews and thumbnails.
    
    Generates:
    - Thumbnail (200px) - WebP format for listing/grid view
    - Preview HD (1280x720) - WebP format for quality viewing
    
    Optimizations:
    - WebP format (30% smaller than JPEG)
    - Stripped EXIF metadata (privacy + smaller files)
    - Reduced resolution (faster loading)
    
    Uses system temp directory for temporary files.
    """
    
    # HD dimensions (reduced from FullHD for faster loading)
    PREVIEW_WIDTH = 1280
    PREVIEW_HEIGHT = 720
    
    # Thumbnail size
    THUMBNAIL_SIZE = 200
    
    # Quality settings
    PREVIEW_QUALITY = 80  # Good quality, reasonable size
    THUMBNAIL_QUALITY = 75  # Lower quality for thumbnails
    
    def process(self, file_path: str, laudo_id: int) -> Dict:
        """
        Process an image file:
        1. Generate preview WebP (HD quality)
        2. Generate thumbnail WebP (200px)
        3. Strip all EXIF metadata
        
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
        
        # Generate HD quality preview (WebP) in temp dir
        preview_path = self._generate_preview(image, base_name)
        
        # Generate thumbnail (WebP, 200px) in temp dir
        thumb_path = self._generate_thumbnail(image, base_name)
        
        return {
            "preview_path": str(preview_path) if preview_path else None,
            "thumbnail_path": str(thumb_path) if thumb_path else None,
        }
    
    def _generate_preview(self, image: Image.Image, base_name: str) -> Optional[str]:
        """
        Generate HD quality WebP preview from image.
        
        - Portrait images: 720x1280
        - Landscape images: 1280x720
        
        Uses WebP format for optimal quality/size ratio.
        Strips all EXIF metadata.
        Returns path to temp file.
        """
        try:
            # Make a copy to avoid modifying original
            img = image.copy()
            
            # Determine orientation and target size
            width, height = img.size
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
            img = img.resize((new_width, new_height), Image.Resampling.LANCZOS)
            
            # Create temp file for preview
            fd, temp_path = tempfile.mkstemp(suffix='.webp', prefix=f'{base_name}_preview_')
            os.close(fd)
            
            # Ensure RGB mode for WebP
            if img.mode == 'L':
                img = img.convert('RGB')
            elif img.mode == 'RGBA':
                # Convert RGBA to RGB with white background
                background = Image.new('RGB', img.size, (255, 255, 255))
                background.paste(img, mask=img.split()[3])
                img = background
            elif img.mode != 'RGB':
                img = img.convert('RGB')
            
            # Save as WebP without EXIF data (clean save strips metadata)
            img.save(temp_path, 'WEBP', quality=self.PREVIEW_QUALITY, method=6)
            
            return temp_path
            
        except Exception as e:
            print(f"Error generating preview: {e}")
            return None
    
    def _generate_thumbnail(self, image: Image.Image, base_name: str) -> Optional[str]:
        """
        Generate small thumbnail (200px) for listing/grid view.
        Uses WebP for optimal file size.
        Strips all metadata.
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
            fd, temp_path = tempfile.mkstemp(suffix='.webp', prefix=f'{base_name}_thumb_')
            os.close(fd)
            
            # Ensure RGB mode for WebP
            if img.mode == 'RGBA':
                background = Image.new('RGB', img.size, (255, 255, 255))
                background.paste(img, mask=img.split()[3])
                img = background
            elif img.mode != 'RGB':
                img = img.convert('RGB')
            
            # Save as WebP (strips metadata by default)
            img.save(temp_path, 'WEBP', quality=self.THUMBNAIL_QUALITY, method=6)
            
            return temp_path
            
        except Exception as e:
            print(f"Error generating thumbnail: {e}")
            return None
