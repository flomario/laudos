"""
LAUDSIS - Laudos Routes
Rotas CRUD de laudos com Kanban
"""

from typing import Optional
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from sqlalchemy import or_, func

from app.db.database import get_db
from app.core.deps import get_current_user, get_current_super_or_admin
from app.models import Laudo, LaudoStatus, LaudoPrioridade, Animal, Tutor, User, UserType
from app.schemas.laudo import (
    LaudoCreate, LaudoUpdate, LaudoResponse, 
    LaudoList, LaudoStatusUpdate, LaudoKanbanColumn
)

router = APIRouter(prefix="/laudos", tags=["Laudos"])


def generate_protocol(db: Session) -> str:
    """
    Gera um protocolo único no formato AAAAMMDD-NNNNNN.
    
    Exemplo: 20251231-000001
    """
    today = datetime.now().strftime("%Y%m%d")
    
    # Buscar último protocolo (número global, não reinicia por dia)
    last = db.query(Laudo).filter(
        Laudo.protocolo.isnot(None)
    ).order_by(Laudo.id.desc()).first()
    
    if last and last.protocolo:
        # Extrair número e incrementar
        try:
            last_num = int(last.protocolo.split("-")[1])
            new_num = last_num + 1
        except (IndexError, ValueError):
            new_num = 1
    else:
        new_num = 1
    
    return f"{today}-{new_num:06d}"


@router.get("", response_model=LaudoList)
async def list_laudos(
    page: int = Query(1, ge=1),
    per_page: int = Query(20, ge=1, le=100),
    search: Optional[str] = None,
    status: Optional[str] = None,
    prioridade: Optional[str] = None,
    animal_id: Optional[int] = None,
    tutor_id: Optional[int] = None,
    user_id: Optional[int] = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Lista laudos da clínica do usuário."""
    query = db.query(Laudo)
    
    # Filtro por clínica (exceto super)
    if current_user.user_type != UserType.SUPER:
        query = query.filter(Laudo.clinic_id == current_user.clinic_id)
    
    # Filtro por busca
    if search:
        query = query.filter(
            or_(
                Laudo.titulo.ilike(f"%{search}%"),
                Laudo.protocolo.ilike(f"%{search}%"),
                Laudo.paciente_nome.ilike(f"%{search}%"),
                Laudo.tutor_nome.ilike(f"%{search}%")
            )
        )
    
    # Filtro por status
    if status:
        query = query.filter(Laudo.status == status)
    
    # Filtro por prioridade
    if prioridade:
        query = query.filter(Laudo.prioridade == prioridade)
    
    # Filtro por animal
    if animal_id:
        query = query.filter(Laudo.animal_id == animal_id)
    
    # Filtro por tutor
    if tutor_id:
        query = query.filter(Laudo.tutor_id == tutor_id)
    
    # Filtro por responsável
    if user_id:
        query = query.filter(Laudo.user_id == user_id)
    
    # Contagem total
    total = query.count()
    
    # Paginação
    offset = (page - 1) * per_page
    laudos = query.order_by(Laudo.created_at.desc()).offset(offset).limit(per_page).all()
    
    return LaudoList(
        items=[LaudoResponse.model_validate(l) for l in laudos],
        total=total,
        page=page,
        per_page=per_page,
        pages=(total + per_page - 1) // per_page
    )


@router.get("/kanban", response_model=list[LaudoKanbanColumn])
async def get_kanban(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Retorna laudos organizados para o Kanban.
    
    Colunas: Pendente, Em Andamento, Concluído
    """
    columns = [
        {"status": "pendente", "label": "Pendente"},
        {"status": "em_andamento", "label": "Em Andamento"},
        {"status": "concluido", "label": "Concluído"},
    ]
    
    result = []
    
    for col in columns:
        query = db.query(Laudo).filter(Laudo.status == col["status"])
        
        # Filtro por clínica (exceto super)
        if current_user.user_type != UserType.SUPER:
            query = query.filter(Laudo.clinic_id == current_user.clinic_id)
        
        count = query.count()
        items = query.order_by(
            Laudo.prioridade.desc(),  # Alta primeiro
            Laudo.created_at.asc()    # Mais antigo primeiro
        ).limit(50).all()
        
        result.append(LaudoKanbanColumn(
            status=col["status"],
            label=col["label"],
            count=count,
            items=[LaudoResponse.model_validate(l) for l in items]
        ))
    
    return result


@router.get("/stats")
async def get_stats(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Retorna estatísticas de laudos para o dashboard."""
    query = db.query(Laudo)
    
    # Filtro por clínica (exceto super)
    if current_user.user_type != UserType.SUPER:
        query = query.filter(Laudo.clinic_id == current_user.clinic_id)
    
    # Contagem por status
    stats = {
        "total": query.count(),
        "pendente": query.filter(Laudo.status == "pendente").count(),
        "em_andamento": query.filter(Laudo.status == "em_andamento").count(),
        "concluido": query.filter(Laudo.status == "concluido").count(),
        "alta_prioridade": query.filter(Laudo.prioridade == "alta").count(),
    }
    
    return stats


@router.get("/{laudo_id}", response_model=LaudoResponse)
async def get_laudo(
    laudo_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Obtém um laudo por ID."""
    laudo = db.query(Laudo).filter(Laudo.id == laudo_id).first()
    
    if not laudo:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Laudo não encontrado"
        )
    
    # Verificar acesso
    if current_user.user_type != UserType.SUPER:
        if laudo.clinic_id != current_user.clinic_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Acesso negado"
            )
    
    return LaudoResponse.model_validate(laudo)


@router.post("", response_model=LaudoResponse, status_code=status.HTTP_201_CREATED)
async def create_laudo(
    data: LaudoCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Cria um novo laudo."""
    # Gerar protocolo
    protocolo = generate_protocol(db)
    
    # Preencher dados do animal e tutor (desnormalizados)
    paciente_nome = data.paciente_nome
    paciente_especie = data.paciente_especie
    paciente_raca = data.paciente_raca
    tutor_nome = data.tutor_nome
    tutor_telefone = data.tutor_telefone
    
    if data.animal_id:
        animal = db.query(Animal).filter(Animal.id == data.animal_id).first()
        if animal:
            paciente_nome = paciente_nome or animal.name
            if animal.species:
                paciente_especie = paciente_especie or animal.species.name
            if animal.breed:
                paciente_raca = paciente_raca or animal.breed.name
            if animal.tutor:
                tutor_nome = tutor_nome or animal.tutor.name
                tutor_telefone = tutor_telefone or animal.tutor.phone
                data.tutor_id = data.tutor_id or animal.tutor_id
    
    laudo = Laudo(
        **data.model_dump(exclude={"paciente_nome", "paciente_especie", "paciente_raca", "tutor_nome", "tutor_telefone", "status", "prioridade"}),
        protocolo=protocolo,
        clinic_id=current_user.clinic_id,
        created_by=current_user.id,
        paciente_nome=paciente_nome,
        paciente_especie=paciente_especie,
        paciente_raca=paciente_raca,
        tutor_nome=tutor_nome,
        tutor_telefone=tutor_telefone,
        status=LaudoStatus(data.status),
        prioridade=LaudoPrioridade(data.prioridade)
    )
    
    db.add(laudo)
    db.commit()
    db.refresh(laudo)
    
    return LaudoResponse.model_validate(laudo)


@router.put("/{laudo_id}", response_model=LaudoResponse)
async def update_laudo(
    laudo_id: int,
    data: LaudoUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Atualiza um laudo."""
    laudo = db.query(Laudo).filter(Laudo.id == laudo_id).first()
    
    if not laudo:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Laudo não encontrado"
        )
    
    # Verificar acesso
    if current_user.user_type != UserType.SUPER:
        if laudo.clinic_id != current_user.clinic_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Acesso negado"
            )
    
    # Atualizar campos
    update_data = data.model_dump(exclude_unset=True)
    
    # Converter enums
    if "status" in update_data:
        update_data["status"] = LaudoStatus(update_data["status"])
        # Marcar data de conclusão se mudou para concluído
        if update_data["status"] == LaudoStatus.CONCLUIDO and laudo.concluded_at is None:
            laudo.concluded_at = datetime.utcnow()
    
    if "prioridade" in update_data:
        update_data["prioridade"] = LaudoPrioridade(update_data["prioridade"])
    
    for field, value in update_data.items():
        setattr(laudo, field, value)
    
    db.commit()
    db.refresh(laudo)
    
    return LaudoResponse.model_validate(laudo)


@router.patch("/{laudo_id}/status", response_model=LaudoResponse)
async def update_laudo_status(
    laudo_id: int,
    data: LaudoStatusUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Atualiza apenas o status do laudo (para Kanban drag-and-drop).
    """
    laudo = db.query(Laudo).filter(Laudo.id == laudo_id).first()
    
    if not laudo:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Laudo não encontrado"
        )
    
    # Verificar acesso
    if current_user.user_type != UserType.SUPER:
        if laudo.clinic_id != current_user.clinic_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Acesso negado"
            )
    
    new_status = LaudoStatus(data.status)
    laudo.status = new_status
    
    # Marcar data de conclusão se mudou para concluído
    if new_status == LaudoStatus.CONCLUIDO and laudo.concluded_at is None:
        laudo.concluded_at = datetime.utcnow()
    
    db.commit()
    db.refresh(laudo)
    
    return LaudoResponse.model_validate(laudo)


@router.delete("/{laudo_id}")
async def delete_laudo(
    laudo_id: int,
    current_user: User = Depends(get_current_super_or_admin),
    db: Session = Depends(get_db)
):
    """Remove um laudo."""
    laudo = db.query(Laudo).filter(Laudo.id == laudo_id).first()
    
    if not laudo:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Laudo não encontrado"
        )
    
    # Verificar acesso
    if current_user.user_type != UserType.SUPER:
        if laudo.clinic_id != current_user.clinic_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Acesso negado"
            )
    
    db.delete(laudo)
    db.commit()
    
    return {"message": "Laudo removido com sucesso"}


@router.get("/{laudo_id}/pdf")
async def download_laudo_pdf(
    laudo_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Gera e retorna o PDF do laudo.
    """
    from fastapi.responses import FileResponse
    from app.services.pdf import generate_laudo_pdf
    from pathlib import Path
    
    laudo = db.query(Laudo).filter(Laudo.id == laudo_id).first()
    
    if not laudo:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Laudo não encontrado"
        )
    
    # Verificar acesso
    if current_user.user_type != UserType.SUPER:
        if laudo.clinic_id != current_user.clinic_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Acesso negado"
            )
    
    try:
        pdf_path = generate_laudo_pdf(laudo_id)
        
        return FileResponse(
            path=pdf_path,
            filename=f"laudo_{laudo.protocolo}.pdf",
            media_type="application/pdf"
        )
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Erro ao gerar PDF: {str(e)}"
        )

