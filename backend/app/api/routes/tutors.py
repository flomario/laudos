"""
LAUDSIS - Tutors Routes
Rotas CRUD de tutores
"""

from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from sqlalchemy import or_

from app.db.database import get_db
from app.core.deps import get_current_user, get_current_super_or_admin
from app.models import Tutor, ClinicTutor, User, UserType, TutorObservation
from app.schemas.tutor import (
    TutorCreate, TutorUpdate, TutorResponse, TutorList, TutorSearch,
    TutorObservationCreate, TutorObservationResponse, TutorDetailsResponse
)

router = APIRouter(prefix="/tutors", tags=["Tutores"])


def tutor_to_response(tutor: Tutor, db = None) -> TutorResponse:
    """Converte um tutor para TutorResponse incluindo clinic_name e clinic_count."""
    data = TutorResponse.model_validate(tutor)
    if tutor.clinic:
        data.clinic_name = tutor.clinic.name
    
    # Contar clínicas vinculadas (original + compartilhadas)
    if db:
        shared_count = db.query(ClinicTutor).filter(ClinicTutor.tutor_id == tutor.id).count()
        data.clinic_count = 1 + shared_count  # 1 (original) + compartilhadas
    return data


@router.get("", response_model=TutorList)
async def list_tutors(
    page: int = Query(1, ge=1),
    per_page: int = Query(20, ge=1, le=100),
    search: Optional[str] = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Lista tutores da clínica do usuário + compartilhados.
    
    Super/Admin veem todos os tutores.
    """
    query = db.query(Tutor)
    
    # Filtrar por clínica (exceto super/admin)
    if current_user.user_type not in (UserType.SUPER, UserType.ADMIN):
        # Tutores da clínica + compartilhados
        shared_ids = db.query(ClinicTutor.tutor_id).filter(
            ClinicTutor.clinic_id == current_user.clinic_id
        ).subquery()
        
        query = query.filter(
            or_(
                Tutor.clinic_id == current_user.clinic_id,
                Tutor.id.in_(shared_ids)
            )
        )
    
    # Filtro por busca
    if search:
        query = query.filter(
            or_(
                Tutor.name.ilike(f"%{search}%"),
                Tutor.cpf.ilike(f"%{search}%"),
                Tutor.phone.ilike(f"%{search}%")
            )
        )
    
    # Contagem total
    total = query.count()
    
    # Paginação
    offset = (page - 1) * per_page
    tutors = query.order_by(Tutor.name).offset(offset).limit(per_page).all()
    
    return TutorList(
        items=[tutor_to_response(t, db) for t in tutors],
        total=total,
        page=page,
        per_page=per_page,
        pages=(total + per_page - 1) // per_page
    )


@router.get("/search-cpf", response_model=TutorSearch)
async def search_tutor_by_cpf(
    cpf: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Busca tutor globalmente por CPF.
    
    Usado para verificar se um tutor já existe em outra clínica
    antes de cadastrar repetidamente.
    """
    tutor = db.query(Tutor).filter(Tutor.cpf == cpf).first()
    
    if not tutor:
        return TutorSearch(cpf=cpf, found=False)
    
    # Verificar se já está na clínica do usuário
    is_mine = tutor.clinic_id == current_user.clinic_id
    is_shared = db.query(ClinicTutor).filter(
        ClinicTutor.clinic_id == current_user.clinic_id,
        ClinicTutor.tutor_id == tutor.id
    ).first() is not None
    
    return TutorSearch(
        cpf=cpf,
        found=True,
        tutor=TutorResponse.model_validate(tutor),
        can_share=not is_mine and not is_shared
    )


@router.get("/autocomplete")
async def autocomplete_tutors(
    q: str = Query(..., min_length=2, description="Termo de busca"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Busca tutores para autocomplete (busca global).
    Retorna id, nome, CPF e is_linked para exibição.
    Busca ignorando acentuação.
    """
    import unicodedata
    
    def remove_accents(text: str) -> str:
        """Remove acentos de uma string."""
        nfkd = unicodedata.normalize('NFKD', text)
        return ''.join(c for c in nfkd if not unicodedata.combining(c))
    
    # Busca global - todos os tutores ativos
    query = db.query(Tutor).filter(Tutor.is_active == True)
    
    # Buscar por nome (case insensitive, starts with)
    q_normalized = remove_accents(q.lower())
    query = query.filter(Tutor.name.ilike(f"{q}%"))
    
    # Limitar resultados
    tutors = query.order_by(Tutor.name).limit(20).all()
    
    # Filtrar no Python por nome normalizado para pegar casos com/sem acento
    filtered_tutors = []
    for t in tutors:
        name_normalized = remove_accents(t.name.lower())
        if name_normalized.startswith(q_normalized) or t.name.lower().startswith(q.lower()):
            filtered_tutors.append(t)
    
    # Se não encontrou com a busca SQL, fazer busca mais ampla
    if not filtered_tutors:
        all_tutors = db.query(Tutor).filter(Tutor.is_active == True).order_by(Tutor.name).limit(100).all()
        for t in all_tutors:
            name_normalized = remove_accents(t.name.lower())
            if name_normalized.startswith(q_normalized):
                filtered_tutors.append(t)
                if len(filtered_tutors) >= 10:
                    break
    
    # Identificar quais tutores estão vinculados à clínica do usuário
    shared_tutor_ids = set()
    if current_user.clinic_id:
        shared_links = db.query(ClinicTutor.tutor_id).filter(
            ClinicTutor.clinic_id == current_user.clinic_id
        ).all()
        shared_tutor_ids = {link.tutor_id for link in shared_links}
    
    return [
        {
            "id": t.id,
            "name": t.name,
            "cpf": t.cpf or "",
            "clinic_id": t.clinic_id,
            "is_linked": t.clinic_id == current_user.clinic_id or t.id in shared_tutor_ids
        }
        for t in filtered_tutors[:10]
    ]


@router.post("/share/{tutor_id}")
async def share_tutor(
    tutor_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Compartilha um tutor de outra clínica para a clínica atual.
    """
    tutor = db.query(Tutor).filter(Tutor.id == tutor_id).first()
    
    if not tutor:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Tutor não encontrado"
        )
    
    # Verificar se já está compartilhado
    existing = db.query(ClinicTutor).filter(
        ClinicTutor.clinic_id == current_user.clinic_id,
        ClinicTutor.tutor_id == tutor_id
    ).first()
    
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Tutor já está compartilhado com sua clínica"
        )
    
    # Criar compartilhamento
    share = ClinicTutor(
        clinic_id=current_user.clinic_id,
        tutor_id=tutor_id,
        shared_by=current_user.id
    )
    db.add(share)
    db.commit()
    
    return {"message": "Tutor compartilhado com sucesso"}


@router.get("/check-unique")
async def check_tutor_unique(
    field: str = Query(..., description="Campo a verificar: phone ou email"),
    value: str = Query(..., description="Valor a verificar"),
    exclude_id: Optional[int] = Query(None, description="ID do tutor a excluir da verificação"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Verifica se um telefone ou email já está em uso por outro tutor.
    """
    if field not in ["phone", "email"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Campo inválido. Use 'phone' ou 'email'"
        )
    
    query = db.query(Tutor)
    
    if field == "phone":
        query = query.filter(Tutor.phone == value)
    else:
        query = query.filter(Tutor.email == value)
    
    if exclude_id:
        query = query.filter(Tutor.id != exclude_id)
    
    exists = query.first() is not None
    return {"exists": exists, "field": field}


@router.get("/{tutor_id}/details", response_model=TutorDetailsResponse)
async def get_tutor_details(
    tutor_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Obtém detalhes completos do tutor para ficha (modal read-only).
    Inclui clínicas vinculadas e observações.
    """
    from app.models import Clinic
    from app.schemas.tutor import TutorDetailsResponse, ClinicLinkInfo
    
    tutor = db.query(Tutor).filter(Tutor.id == tutor_id).first()
    
    if not tutor:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Tutor não encontrado"
        )
    
    # Verificar acesso (exceto super)
    if current_user.user_type != UserType.SUPER:
        is_mine = tutor.clinic_id == current_user.clinic_id
        is_shared = db.query(ClinicTutor).filter(
            ClinicTutor.clinic_id == current_user.clinic_id,
            ClinicTutor.tutor_id == tutor.id
        ).first() is not None
        
        if not is_mine and not is_shared:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Acesso negado a este tutor"
            )
    
    # Montar resposta base
    response = TutorDetailsResponse.model_validate(tutor)
    
    # Buscar clínicas vinculadas
    clinic_links = []
    
    # Clínica original
    if tutor.clinic:
        clinic_links.append(ClinicLinkInfo(
            clinic_id=tutor.clinic.id,
            clinic_name=tutor.clinic.name,
            is_original=True
        ))
    
    # Clínicas compartilhadas
    shared_links = db.query(ClinicTutor, Clinic).join(
        Clinic, ClinicTutor.clinic_id == Clinic.id
    ).filter(ClinicTutor.tutor_id == tutor.id).all()
    
    for link, clinic in shared_links:
        # Filtrar por permissão: colaboradores veem apenas sua clínica
        if current_user.user_type in (UserType.SUPER, UserType.ADMIN):
            clinic_links.append(ClinicLinkInfo(
                clinic_id=clinic.id,
                clinic_name=clinic.name,
                is_original=False
            ))
        elif clinic.id == current_user.clinic_id:
            clinic_links.append(ClinicLinkInfo(
                clinic_id=clinic.id,
                clinic_name=clinic.name,
                is_original=False
            ))
    
    response.clinic_links = clinic_links
    
    # Buscar observações
    observations = db.query(TutorObservation).filter(
        TutorObservation.tutor_id == tutor.id
    ).order_by(TutorObservation.created_at.desc()).all()
    
    response.observations = [TutorObservationResponse.model_validate(obs) for obs in observations]
    
    return response


@router.get("/{tutor_id}", response_model=TutorResponse)
async def get_tutor(
    tutor_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Obtém um tutor por ID."""
    tutor = db.query(Tutor).filter(Tutor.id == tutor_id).first()
    
    if not tutor:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Tutor não encontrado"
        )
    
    # Verificar acesso (exceto super)
    if current_user.user_type != UserType.SUPER:
        is_mine = tutor.clinic_id == current_user.clinic_id
        is_shared = db.query(ClinicTutor).filter(
            ClinicTutor.clinic_id == current_user.clinic_id,
            ClinicTutor.tutor_id == tutor.id
        ).first() is not None
        
        if not is_mine and not is_shared:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Acesso negado"
            )
    
    return TutorResponse.model_validate(tutor)


@router.post("", response_model=TutorResponse, status_code=status.HTTP_201_CREATED)
async def create_tutor(
    data: TutorCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Cria um novo tutor vinculado à clínica do usuário."""
    # Verificar CPF único (se fornecido)
    if data.cpf:
        existing = db.query(Tutor).filter(Tutor.cpf == data.cpf).first()
        if existing:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Já existe um tutor com este CPF. Use a busca para compartilhar."
            )
    
    # Verificar telefone único
    if data.phone:
        existing = db.query(Tutor).filter(Tutor.phone == data.phone).first()
        if existing:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Já existe um tutor com este telefone."
            )
    
    # Verificar email único (se fornecido)
    if data.email:
        existing = db.query(Tutor).filter(Tutor.email == data.email).first()
        if existing:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Já existe um tutor com este email."
            )
    
    tutor = Tutor(
        **data.model_dump(exclude={'clinic_id'}),
        clinic_id=data.clinic_id if data.clinic_id and current_user.user_type in (UserType.SUPER, UserType.ADMIN) else current_user.clinic_id
    )
    
    db.add(tutor)
    db.commit()
    db.refresh(tutor)
    
    return tutor_to_response(tutor, db)


@router.put("/{tutor_id}", response_model=TutorResponse)
async def update_tutor(
    tutor_id: int,
    data: TutorUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Atualiza um tutor."""
    tutor = db.query(Tutor).filter(Tutor.id == tutor_id).first()
    
    if not tutor:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Tutor não encontrado"
        )
    
    # Verificar permissão (só pode editar se for da clínica original ou admin/super)
    if current_user.user_type not in (UserType.SUPER, UserType.ADMIN):
        if tutor.clinic_id != current_user.clinic_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Você só pode editar tutores cadastrados pela sua clínica"
            )
    
    # Verificar CPF único (se mudou)
    if data.cpf and data.cpf != tutor.cpf:
        existing = db.query(Tutor).filter(Tutor.cpf == data.cpf).first()
        if existing:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Já existe um tutor com este CPF"
            )
    
    # Atualizar campos (excluir clinic_id para colaboradores)
    update_data = data.model_dump(exclude_unset=True)
    
    # Só admin/super podem mudar clinic_id
    if 'clinic_id' in update_data and current_user.user_type not in (UserType.SUPER, UserType.ADMIN):
        del update_data['clinic_id']
    
    for field, value in update_data.items():
        setattr(tutor, field, value)
    
    db.commit()
    db.refresh(tutor)
    
    return tutor_to_response(tutor, db)


@router.delete("/{tutor_id}")
async def delete_tutor(
    tutor_id: int,
    current_user: User = Depends(get_current_super_or_admin),
    db: Session = Depends(get_db)
):
    """Remove um tutor (apenas se não tiver animais vinculados)."""
    tutor = db.query(Tutor).filter(Tutor.id == tutor_id).first()
    
    if not tutor:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Tutor não encontrado"
        )
    
    # Verificar permissão
    if current_user.user_type != UserType.SUPER:
        if tutor.clinic_id != current_user.clinic_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Acesso negado"
            )
    
    # TODO: Verificar se tem animais vinculados
    
    db.delete(tutor)
    db.commit()
    
    return {"message": "Tutor removido com sucesso"}


@router.patch("/{tutor_id}/toggle-active")
async def toggle_tutor_active(
    tutor_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Alterna o status ativo/inativo do tutor."""
    tutor = db.query(Tutor).filter(Tutor.id == tutor_id).first()
    
    if not tutor:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Tutor não encontrado"
        )
    
    # Verificar permissão
    if current_user.user_type not in (UserType.SUPER, UserType.ADMIN):
        if tutor.clinic_id != current_user.clinic_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Acesso negado"
            )
    
    tutor.is_active = not tutor.is_active
    db.commit()
    
    return {"is_active": tutor.is_active}


@router.delete("/{tutor_id}/unlink")
async def unlink_tutor_from_clinic(
    tutor_id: int,
    clinic_id: Optional[int] = Query(None, description="ID da clínica a desvincular"),
    current_user: User = Depends(get_current_super_or_admin),
    db: Session = Depends(get_db)
):
    """
    Desvincula um tutor de uma clínica.
    
    Se clinic_id for fornecido, remove o vínculo dessa clínica específica.
    Se não, remove da clínica do usuário atual.
    """
    tutor = db.query(Tutor).filter(Tutor.id == tutor_id).first()
    
    if not tutor:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Tutor não encontrado"
        )
    
    target_clinic_id = clinic_id or current_user.clinic_id
    
    # Se tutor pertence à clínica original, não pode desvincular
    if tutor.clinic_id == target_clinic_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Não é possível desvincular o tutor da clínica original. Use excluir."
        )
    
    # Remover do clinic_tutor (compartilhamento)
    share = db.query(ClinicTutor).filter(
        ClinicTutor.tutor_id == tutor_id,
        ClinicTutor.clinic_id == target_clinic_id
    ).first()
    
    if not share:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Tutor não está vinculado a esta clínica"
        )
    
    db.delete(share)
    db.commit()
    
    return {"message": "Tutor desvinculado com sucesso"}


@router.get("/{tutor_id}/clinics")
async def list_tutor_clinics(
    tutor_id: int,
    current_user: User = Depends(get_current_super_or_admin),
    db: Session = Depends(get_db)
):
    """
    Lista todas as clínicas vinculadas a um tutor.
    Retorna a clínica original + clínicas compartilhadas com link_id e data.
    """
    from app.models import Clinic
    
    tutor = db.query(Tutor).filter(Tutor.id == tutor_id).first()
    
    if not tutor:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Tutor não encontrado"
        )
    
    clinics = []
    
    # Clínica original (link_id = 0 para identificar)
    if tutor.clinic_id and tutor.clinic:
        clinics.append({
            "link_id": 0,  # 0 indica clínica original
            "clinic_id": tutor.clinic.id,
            "name": tutor.clinic.name,
            "is_original": True,
            "shared_at": tutor.created_at.isoformat() if tutor.created_at else None
        })
    
    # Clínicas compartilhadas - cada vínculo individualmente
    shares = db.query(ClinicTutor).filter(
        ClinicTutor.tutor_id == tutor_id
    ).order_by(ClinicTutor.shared_at.asc()).all()
    
    for share in shares:
        clinic = db.query(Clinic).filter(Clinic.id == share.clinic_id).first()
        if clinic:
            clinics.append({
                "link_id": share.id,  # ID do vínculo para deletar individualmente
                "clinic_id": clinic.id,
                "name": clinic.name,
                "is_original": False,
                "shared_at": share.shared_at.isoformat() if share.shared_at else None
            })
    
    return {"clinics": clinics, "count": len(clinics)}


@router.patch("/{tutor_id}/clinics")
async def update_tutor_clinics(
    tutor_id: int,
    link_ids: list[int],
    current_user: User = Depends(get_current_super_or_admin),
    db: Session = Depends(get_db)
):
    """
    Atualiza as clínicas vinculadas a um tutor.
    
    Recebe uma lista de link_ids que devem permanecer vinculadas.
    link_id = 0 representa a clínica original (não pode ser removida).
    Outros link_ids são IDs da tabela ClinicTutor.
    """
    from app.models import Clinic
    
    tutor = db.query(Tutor).filter(Tutor.id == tutor_id).first()
    
    if not tutor:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Tutor não encontrado"
        )
    
    # Validar que pelo menos 1 link deve permanecer
    if len(link_ids) == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="O tutor deve ter pelo menos 1 clínica vinculada"
        )
    
    # A clínica original (link_id = 0) não pode ser removida
    if tutor.clinic_id and 0 not in link_ids:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Não é possível desvincular o tutor da clínica original. Use excluir."
        )
    
    # Obter todos os vínculos compartilhados
    current_shares = db.query(ClinicTutor).filter(ClinicTutor.tutor_id == tutor_id).all()
    
    # Remover vínculos que não estão na lista de link_ids
    for share in current_shares:
        if share.id not in link_ids:
            db.delete(share)
    
    db.commit()
    
    return {"message": "Clínicas atualizadas com sucesso"}


# ============================================
# OBSERVAÇÕES
# ============================================

@router.get("/{tutor_id}/observations", response_model=list[TutorObservationResponse])
async def list_tutor_observations(
    tutor_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Lista todas as observações de um tutor."""
    tutor = db.query(Tutor).filter(Tutor.id == tutor_id).first()
    
    if not tutor:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Tutor não encontrado"
        )
    
    observations = db.query(TutorObservation).filter(
        TutorObservation.tutor_id == tutor_id
    ).order_by(TutorObservation.created_at.desc()).all()
    
    return [TutorObservationResponse.model_validate(o) for o in observations]


@router.post("/{tutor_id}/observations", response_model=TutorObservationResponse, status_code=status.HTTP_201_CREATED)
async def create_tutor_observation(
    tutor_id: int,
    data: TutorObservationCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Cria uma observação para um tutor.
    
    Observações são imutáveis após criação.
    """
    tutor = db.query(Tutor).filter(Tutor.id == tutor_id).first()
    
    if not tutor:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Tutor não encontrado"
        )
    
    observation = TutorObservation(
        content=data.content,
        tutor_id=tutor_id,
        created_by_id=current_user.id
    )
    
    db.add(observation)
    db.commit()
    db.refresh(observation)
    
    return TutorObservationResponse.model_validate(observation)
