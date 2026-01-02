"""
LAUDSIS - Email Service
Sends emails using SMTP (Gmail, etc.)
"""

import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from typing import Optional
import logging

from app.core.config import settings

logger = logging.getLogger(__name__)


class EmailService:
    """Service for sending emails via SMTP."""
    
    def __init__(self):
        self.host = settings.MAIL_HOST
        self.port = settings.MAIL_PORT
        self.username = settings.MAIL_USERNAME
        self.password = settings.MAIL_PASSWORD
        self.from_address = settings.MAIL_FROM_ADDRESS
        self.from_name = settings.MAIL_FROM_NAME
    
    def is_configured(self) -> bool:
        """Check if email is properly configured."""
        return bool(self.username and self.password)
    
    def send_email(
        self,
        to_email: str,
        subject: str,
        html_content: str,
        text_content: Optional[str] = None
    ) -> bool:
        """
        Send an email using SMTP.
        
        Args:
            to_email: Recipient email address
            subject: Email subject
            html_content: HTML body content
            text_content: Plain text fallback (optional)
            
        Returns:
            True if email sent successfully, False otherwise
        """
        if not self.is_configured():
            logger.error("Email not configured. Set MAIL_USERNAME and MAIL_PASSWORD.")
            return False
        
        try:
            # Create message
            msg = MIMEMultipart("alternative")
            msg["Subject"] = subject
            msg["From"] = f"{self.from_name} <{self.from_address}>"
            msg["To"] = to_email
            
            # Add plain text version
            if text_content:
                msg.attach(MIMEText(text_content, "plain"))
            
            # Add HTML version
            msg.attach(MIMEText(html_content, "html"))
            
            # Connect and send
            with smtplib.SMTP(self.host, self.port) as server:
                server.starttls()  # Enable TLS
                server.login(self.username, self.password)
                server.sendmail(self.from_address, to_email, msg.as_string())
            
            logger.info(f"Email sent successfully to {to_email}")
            return True
            
        except smtplib.SMTPAuthenticationError as e:
            logger.error(f"SMTP Authentication failed: {e}")
            return False
        except smtplib.SMTPException as e:
            logger.error(f"SMTP error: {e}")
            return False
        except Exception as e:
            logger.error(f"Failed to send email: {e}")
            return False
    
    def send_password_email(
        self,
        to_email: str,
        user_name: str,
        password: str
    ) -> bool:
        """
        Send a password notification email.
        
        Args:
            to_email: User's email address
            user_name: User's display name
            password: The new password
            
        Returns:
            True if sent successfully
        """
        subject = "Laudsis - Sua Nova Senha"
        
        html_content = f"""
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="UTF-8">
            <style>
                body {{ font-family: Arial, sans-serif; background-color: #f5f5f5; margin: 0; padding: 20px; }}
                .container {{ max-width: 500px; margin: 0 auto; background: white; border-radius: 8px; padding: 30px; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }}
                .logo {{ text-align: center; margin-bottom: 20px; }}
                .logo-text {{ font-size: 24px; font-weight: bold; color: #3b82f6; }}
                h1 {{ color: #333; font-size: 20px; }}
                .password-box {{ background: #f0f9ff; border: 2px dashed #3b82f6; border-radius: 8px; padding: 20px; text-align: center; margin: 20px 0; }}
                .password {{ font-family: monospace; font-size: 24px; font-weight: bold; color: #1e40af; letter-spacing: 2px; }}
                .warning {{ background: #fef3c7; border-left: 4px solid #f59e0b; padding: 12px; margin: 20px 0; font-size: 14px; color: #92400e; }}
                .footer {{ text-align: center; margin-top: 30px; font-size: 12px; color: #666; }}
            </style>
        </head>
        <body>
            <div class="container">
                <div class="logo">
                    <span class="logo-text">🏥 Laudsis</span>
                </div>
                
                <h1>Olá, {user_name}!</h1>
                
                <p>Sua senha de acesso ao sistema Laudsis foi alterada. Veja abaixo sua nova senha:</p>
                
                <div class="password-box">
                    <div class="password">{password}</div>
                </div>
                
                <div class="warning">
                    <strong>⚠️ Importante:</strong> Por segurança, recomendamos que você altere esta senha após o primeiro acesso.
                </div>
                
                <p>Acesse o sistema em: <a href="https://example.com">https://example.com</a></p>
                
                <div class="footer">
                    <p>Este é um email automático. Por favor, não responda.</p>
                    <p>© {2025} Laudsis - Sistema de Laudos Veterinários</p>
                </div>
            </div>
        </body>
        </html>
        """
        
        text_content = f"""
Olá, {user_name}!

Sua senha de acesso ao sistema Laudsis foi alterada.

Sua nova senha: {password}

⚠️ Por segurança, recomendamos que você altere esta senha após o primeiro acesso.

Acesse o sistema em: https://example.com

---
Este é um email automático. Por favor, não responda.
© 2025 Laudsis - Sistema de Laudos Veterinários
        """
        
        return self.send_email(to_email, subject, html_content, text_content)


# Singleton instance
email_service = EmailService()
