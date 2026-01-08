"""
LAUDSIS - Search API
Busca global em laudos, animais e tutores.
"""

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import or_

from app.db.database import get_db
from app.core.deps import get_current_user
from app.models import User, Laudo, Animal, Tutor

router = APIRouter(prefix="/search", tags=["search"])


@router.get("")
async def global_search(
    q: str = Query(..., min_length=2, description="Termo de busca (mínimo 2 caracteres)"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Busca global em laudos, animais e tutores.
    
    Retorna até 5 resultados de cada categoria.
    """
    search_term = f"%{q.lower()}%"
    
    # Buscar Laudos (por protocolo, nome do animal ou tutor)
    laudos_query = db.query(Laudo).options(
        joinedload(Laudo.animal),
        joinedload(Laudo.tutor)
    ).filter(
        or_(
            Laudo.protocolo.ilike(search_term),
            Laudo.paciente_nome.ilike(search_term),
            Laudo.tutor_nome.ilike(search_term),
            Laudo.titulo.ilike(search_term)
        )
    )
    
    # Filtrar por clínica do usuário (exceto super)
    if current_user.user_type != "super":
        laudos_query = laudos_query.filter(Laudo.clinic_id == current_user.clinic_id)
    
    laudos = laudos_query.limit(5).all()
    
    # Buscar Animais (por nome ou microchip)
    animals_query = db.query(Animal).options(
        joinedload(Animal.tutor),
        joinedload(Animal.species)
    ).filter(
        Animal.is_active == True,
        or_(
            Animal.name.ilike(search_term),
            Animal.microchip.ilike(search_term)
        )
    )
    
    if current_user.user_type != "super":
        animals_query = animals_query.filter(Animal.clinic_id == current_user.clinic_id)
    
    animals = animals_query.limit(5).all()
    
    # Buscar Tutores (por nome, CPF ou email)
    tutors_query = db.query(Tutor).filter(
        Tutor.is_active == True,
        or_(
            Tutor.name.ilike(search_term),
            Tutor.cpf.ilike(search_term),
            Tutor.email.ilike(search_term),
            Tutor.phone.ilike(search_term)
        )
    )
    
    if current_user.user_type != "super":
        tutors_query = tutors_query.filter(Tutor.clinic_id == current_user.clinic_id)
    
    tutors = tutors_query.limit(5).all()
    
    # Formatar resposta
    return {
        "laudos": [
            {
                "id": l.id,
                "protocolo": l.protocolo,
                "titulo": l.titulo,
                "animal_name": l.animal.name if l.animal else l.paciente_nome,
                "tutor_name": l.tutor.name if l.tutor else l.tutor_nome,
                "status": l.status.value if l.status else None
            }
            for l in laudos
        ],
        "animais": [
            {
                "id": a.id,
                "name": a.name,
                "species": a.species.name if a.species else None,
                "tutor_name": a.tutor.name if a.tutor else None
            }
            for a in animals
        ],
        "tutores": [
            {
                "id": t.id,
                "name": t.name,
                "cpf": t.cpf,
                "phone": t.phone,
                "email": t.email
            }
            for t in tutors
        ]
    }
