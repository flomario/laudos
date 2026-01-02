"""
LAUDSIS - PDF Generation Service
Generate PDF reports for laudos
"""

import io
from pathlib import Path
from datetime import datetime
from typing import Optional

from app.core.config import settings
from app.db.database import SessionLocal
from app.models import Laudo, LaudoAttachment


def generate_laudo_pdf(laudo_id: int) -> str:
    """
    Generate a PDF for the given laudo.
    Returns the path to the generated PDF.
    """
    # Import here to avoid circular imports and optional dependency
    try:
        from reportlab.lib import colors
        from reportlab.lib.pagesizes import A4
        from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
        from reportlab.lib.units import cm
        from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, Image
    except ImportError:
        raise ImportError("reportlab is required for PDF generation. Install with: pip install reportlab")
    
    db = SessionLocal()
    
    try:
        laudo = db.query(Laudo).filter(Laudo.id == laudo_id).first()
        
        if not laudo:
            raise ValueError(f"Laudo {laudo_id} not found")
        
        # Create output directory
        output_dir = Path(settings.STORAGE_LOCAL_PATH) / f"clinic_{laudo.clinic_id}" / "pdfs"
        output_dir.mkdir(parents=True, exist_ok=True)
        
        output_path = output_dir / f"laudo_{laudo.protocolo}.pdf"
        
        # Create PDF
        doc = SimpleDocTemplate(
            str(output_path),
            pagesize=A4,
            rightMargin=2*cm,
            leftMargin=2*cm,
            topMargin=2*cm,
            bottomMargin=2*cm
        )
        
        styles = getSampleStyleSheet()
        title_style = ParagraphStyle(
            'Title',
            parent=styles['Heading1'],
            fontSize=16,
            spaceAfter=12,
            textColor=colors.darkblue
        )
        
        elements = []
        
        # Header
        elements.append(Paragraph(f"LAUDO VETERINÁRIO", title_style))
        elements.append(Paragraph(f"<b>Protocolo:</b> {laudo.protocolo}", styles['Normal']))
        elements.append(Spacer(1, 0.5*cm))
        
        # Patient info table
        patient_data = [
            ["<b>Paciente</b>", laudo.paciente_nome or "-"],
            ["<b>Espécie</b>", laudo.paciente_especie or "-"],
            ["<b>Raça</b>", laudo.paciente_raca or "-"],
        ]
        
        patient_table = Table([[Paragraph(c, styles['Normal']) for c in row] for row in patient_data], colWidths=[4*cm, 12*cm])
        patient_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (0, -1), colors.lightgrey),
            ('GRID', (0, 0), (-1, -1), 0.5, colors.grey),
            ('PADDING', (0, 0), (-1, -1), 6),
        ]))
        elements.append(patient_table)
        elements.append(Spacer(1, 0.5*cm))
        
        # Tutor info
        tutor_data = [
            ["<b>Tutor</b>", laudo.tutor_nome or "-"],
            ["<b>Telefone</b>", laudo.tutor_telefone or "-"],
        ]
        
        tutor_table = Table([[Paragraph(c, styles['Normal']) for c in row] for row in tutor_data], colWidths=[4*cm, 12*cm])
        tutor_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (0, -1), colors.lightgrey),
            ('GRID', (0, 0), (-1, -1), 0.5, colors.grey),
            ('PADDING', (0, 0), (-1, -1), 6),
        ]))
        elements.append(tutor_table)
        elements.append(Spacer(1, 1*cm))
        
        # Exam info
        elements.append(Paragraph("<b>TIPO DE EXAME</b>", styles['Heading2']))
        elements.append(Paragraph(laudo.titulo or "-", styles['Normal']))
        elements.append(Spacer(1, 0.5*cm))
        
        # Description
        if laudo.descricao:
            elements.append(Paragraph("<b>DESCRIÇÃO / ACHADOS</b>", styles['Heading2']))
            elements.append(Paragraph(laudo.descricao, styles['Normal']))
            elements.append(Spacer(1, 0.5*cm))
        
        # Conclusion
        if laudo.conclusao:
            elements.append(Paragraph("<b>CONCLUSÃO</b>", styles['Heading2']))
            elements.append(Paragraph(laudo.conclusao, styles['Normal']))
            elements.append(Spacer(1, 1*cm))
        
        # Footer
        elements.append(Spacer(1, 2*cm))
        elements.append(Paragraph("_" * 40, styles['Normal']))
        elements.append(Paragraph("Médico Veterinário Responsável", styles['Normal']))
        elements.append(Spacer(1, 0.5*cm))
        elements.append(Paragraph(
            f"Gerado em: {datetime.now().strftime('%d/%m/%Y às %H:%M')}",
            ParagraphStyle('Footer', parent=styles['Normal'], fontSize=8, textColor=colors.grey)
        ))
        
        # Build PDF
        doc.build(elements)
        
        return str(output_path)
        
    finally:
        db.close()
