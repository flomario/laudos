"""
LAUDSIS - Species and Breeds Routes
Rotas CRUD de espécies e raças
"""

from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, status, Query, UploadFile, File
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from io import BytesIO

from app.db.database import get_db
from app.core.deps import get_current_user, get_current_super_user
from app.models import Species, Breed, User
from app.schemas.species import (
    SpeciesCreate, SpeciesUpdate, SpeciesResponse, SpeciesWithBreeds,
    BreedCreate, BreedUpdate, BreedResponse, BreedWithSpecies
)

router = APIRouter(prefix="/species", tags=["Espécies e Raças"])


# ========================================
# Species (Espécies)
# ========================================

@router.get("", response_model=list[SpeciesResponse])
async def list_species(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Lista todas as espécies.
    
    Qualquer usuário autenticado pode acessar.
    """
    species = db.query(Species).order_by(Species.name).all()
    return [SpeciesResponse.model_validate(s) for s in species]


@router.get("/check-unique")
async def check_species_unique(
    name: str = Query(..., description="Nome da espécie a verificar"),
    exclude_id: Optional[int] = Query(None, description="ID da espécie a excluir da verificação"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Verifica se uma espécie com este nome já existe.
    """
    query = db.query(Species).filter(Species.name.ilike(name))
    if exclude_id:
        query = query.filter(Species.id != exclude_id)
    exists = query.first() is not None
    return {"exists": exists}


@router.post("/import")
async def import_species(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_super_user),
    db: Session = Depends(get_db)
):
    """
    Importa espécies de arquivo Excel (.xlsx).
    
    Formato esperado:
    - Coluna A: Nome da espécie (sem cabeçalho)
    - Espécies já existentes serão ignoradas
    - Duplicatas no próprio arquivo são ignoradas
    """
    if not file.filename.endswith(('.xlsx', '.xls')):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Formato de arquivo inválido. Use .xlsx ou .xls"
        )
    
    try:
        import openpyxl
        content = await file.read()
        wb = openpyxl.load_workbook(BytesIO(content), read_only=True)
        ws = wb.active
        
        # Coletar nomes únicos do arquivo
        names_from_file = set()
        duplicates_in_file = 0
        
        for row in ws.iter_rows(min_row=1, max_col=1, values_only=True):
            name = row[0]
            if not name or not isinstance(name, str):
                continue
            
            name = name.strip()
            if not name:
                continue
            
            name_lower = name.lower()
            if name_lower in [n.lower() for n in names_from_file]:
                duplicates_in_file += 1
                continue
            
            names_from_file.add(name)
        
        # Verificar quais já existem no banco
        imported = 0
        already_exists = 0
        
        for name in names_from_file:
            existing = db.query(Species).filter(Species.name.ilike(name)).first()
            if existing:
                already_exists += 1
                continue
            
            # Criar nova espécie
            species = Species(name=name)
            db.add(species)
            db.flush()  # Garante que não há conflitos
            imported += 1
        
        db.commit()
        
        return {
            "imported": imported,
            "already_exists": already_exists,
            "duplicates_in_file": duplicates_in_file,
            "message": f"Importação concluída: {imported} espécies importadas, {already_exists} já existentes, {duplicates_in_file} duplicatas no arquivo"
        }
    except Exception as e:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Erro ao processar arquivo: {str(e)}"
        )


@router.get("/export")
async def export_species(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Exporta todas as espécies para arquivo Excel.
    
    Formato do arquivo:
    - Coluna A: Nome da espécie
    - Sem cabeçalho (pronto para reimportação)
    """
    import openpyxl
    
    species = db.query(Species).order_by(Species.name).all()
    
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "Espécies"
    
    for row_num, s in enumerate(species, start=1):
        ws.cell(row=row_num, column=1, value=s.name)
    
    # Ajustar largura da coluna
    ws.column_dimensions['A'].width = 40
    
    # Salvar em memória
    output = BytesIO()
    wb.save(output)
    output.seek(0)
    
    return StreamingResponse(
        output,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": "attachment; filename=especies.xlsx"}
    )

@router.get("/{species_id}", response_model=SpeciesWithBreeds)
async def get_species(
    species_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Obtém uma espécie com suas raças.
    """
    species = db.query(Species).filter(Species.id == species_id).first()
    
    if not species:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Espécie não encontrada"
        )
    
    return SpeciesWithBreeds.model_validate(species)


@router.post("", response_model=SpeciesResponse, status_code=status.HTTP_201_CREATED)
async def create_species(
    data: SpeciesCreate,
    current_user: User = Depends(get_current_super_user),
    db: Session = Depends(get_db)
):
    """
    Cria uma nova espécie.
    
    Apenas super admins podem criar espécies.
    """
    # Verificar nome único
    existing = db.query(Species).filter(Species.name == data.name).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Já existe uma espécie com este nome"
        )
    
    species = Species(name=data.name)
    db.add(species)
    db.commit()
    db.refresh(species)
    
    return SpeciesResponse.model_validate(species)


@router.put("/{species_id}", response_model=SpeciesResponse)
async def update_species(
    species_id: int,
    data: SpeciesUpdate,
    current_user: User = Depends(get_current_super_user),
    db: Session = Depends(get_db)
):
    """
    Atualiza uma espécie.
    """
    species = db.query(Species).filter(Species.id == species_id).first()
    
    if not species:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Espécie não encontrada"
        )
    
    if data.name:
        # Verificar nome único
        existing = db.query(Species).filter(
            Species.name == data.name,
            Species.id != species_id
        ).first()
        if existing:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Já existe uma espécie com este nome"
            )
        species.name = data.name
    
    db.commit()
    db.refresh(species)
    
    return SpeciesResponse.model_validate(species)


@router.delete("/{species_id}")
async def delete_species(
    species_id: int,
    current_user: User = Depends(get_current_super_user),
    db: Session = Depends(get_db)
):
    """
    Remove uma espécie e suas raças.
    
    CUIDADO: Isso é uma exclusão permanente!
    """
    species = db.query(Species).filter(Species.id == species_id).first()
    
    if not species:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Espécie não encontrada"
        )
    
    # Verificar se há animais usando esta espécie
    # (será implementado quando tivermos a tabela de animais conectada)
    
    db.delete(species)
    db.commit()
    
    return {"message": "Espécie removida com sucesso"}


# ========================================
# Breeds (Raças)
# ========================================

@router.get("/{species_id}/breeds", response_model=list[BreedResponse])
async def list_breeds(
    species_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Lista raças de uma espécie.
    """
    breeds = db.query(Breed).filter(
        Breed.species_id == species_id
    ).order_by(Breed.name).all()
    
    return [BreedResponse.model_validate(b) for b in breeds]


@router.post("/{species_id}/breeds", response_model=BreedResponse, status_code=status.HTTP_201_CREATED)
async def create_breed(
    species_id: int,
    data: BreedCreate,
    current_user: User = Depends(get_current_super_user),
    db: Session = Depends(get_db)
):
    """
    Cria uma nova raça.
    """
    # Verificar se espécie existe
    species = db.query(Species).filter(Species.id == species_id).first()
    if not species:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Espécie não encontrada"
        )
    
    # Verificar nome único na espécie
    existing = db.query(Breed).filter(
        Breed.name == data.name,
        Breed.species_id == species_id
    ).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Já existe uma raça com este nome nesta espécie"
        )
    
    breed = Breed(name=data.name, species_id=species_id)
    db.add(breed)
    db.commit()
    db.refresh(breed)
    
    return BreedResponse.model_validate(breed)


@router.put("/breeds/{breed_id}", response_model=BreedResponse)
async def update_breed(
    breed_id: int,
    data: BreedUpdate,
    current_user: User = Depends(get_current_super_user),
    db: Session = Depends(get_db)
):
    """
    Atualiza uma raça.
    """
    breed = db.query(Breed).filter(Breed.id == breed_id).first()
    
    if not breed:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Raça não encontrada"
        )
    
    if data.name:
        species_id = data.species_id or breed.species_id
        existing = db.query(Breed).filter(
            Breed.name == data.name,
            Breed.species_id == species_id,
            Breed.id != breed_id
        ).first()
        if existing:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Já existe uma raça com este nome nesta espécie"
            )
        breed.name = data.name
    
    if data.species_id:
        # Verificar se espécie existe
        species = db.query(Species).filter(Species.id == data.species_id).first()
        if not species:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Espécie não encontrada"
            )
        breed.species_id = data.species_id
    
    db.commit()
    db.refresh(breed)
    
    return BreedResponse.model_validate(breed)


@router.delete("/breeds/{breed_id}")
async def delete_breed(
    breed_id: int,
    current_user: User = Depends(get_current_super_user),
    db: Session = Depends(get_db)
):
    """
    Remove uma raça.
    """
    breed = db.query(Breed).filter(Breed.id == breed_id).first()
    
    if not breed:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Raça não encontrada"
        )
    
    db.delete(breed)
    db.commit()
    
    return {"message": "Raça removida com sucesso"}


# ========================================
# Breeds - Endpoints Adicionais
# ========================================

@router.get("/breeds/all", response_model=list[BreedWithSpecies])
async def list_all_breeds(
    search: Optional[str] = Query(None, description="Buscar por nome da raça"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Lista todas as raças de todas as espécies.
    
    Permite busca por nome (mínimo 2 caracteres).
    """
    query = db.query(Breed).join(Species)
    
    if search and len(search) >= 2:
        query = query.filter(Breed.name.ilike(f"%{search}%"))
    
    breeds = query.order_by(Species.name, Breed.name).all()
    return [BreedWithSpecies.model_validate(b) for b in breeds]


@router.get("/breeds/check-unique")
async def check_breed_unique(
    name: str = Query(..., description="Nome da raça a verificar"),
    species_id: int = Query(..., description="ID da espécie"),
    exclude_id: Optional[int] = Query(None, description="ID da raça a excluir da verificação"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Verifica se uma raça com este nome já existe na espécie especificada.
    """
    query = db.query(Breed).filter(
        Breed.name.ilike(name),
        Breed.species_id == species_id
    )
    if exclude_id:
        query = query.filter(Breed.id != exclude_id)
    exists = query.first() is not None
    return {"exists": exists}


@router.post("/breeds/import")
async def import_breeds(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_super_user),
    db: Session = Depends(get_db)
):
    """
    Importa raças de arquivo Excel (.xlsx).
    
    Formato esperado:
    - Coluna A: Nome da espécie (texto)
    - Coluna B: Nome da raça
    - Sem cabeçalho
    - Espécies não encontradas serão ignoradas
    - Raças já existentes serão ignoradas
    - Duplicatas no próprio arquivo são ignoradas
    """
    if not file.filename.endswith(('.xlsx', '.xls')):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Formato de arquivo inválido. Use .xlsx ou .xls"
        )
    
    try:
        import openpyxl
        content = await file.read()
        wb = openpyxl.load_workbook(BytesIO(content), read_only=True)
        ws = wb.active
        
        # Cache de espécies para evitar consultas repetidas
        species_cache = {}
        all_species = db.query(Species).all()
        for s in all_species:
            species_cache[s.name.lower()] = s.id
        
        # Coletar pares únicos (espécie + raça) do arquivo
        breeds_from_file = set()  # (species_id, breed_name_lower)
        breeds_to_import = []  # [(species_id, breed_name)]
        duplicates_in_file = 0
        species_not_found = 0
        
        for row in ws.iter_rows(min_row=1, max_col=2, values_only=True):
            species_name = row[0]
            breed_name = row[1]
            
            if not species_name or not breed_name:
                continue
            
            if not isinstance(species_name, str) or not isinstance(breed_name, str):
                continue
            
            species_name = species_name.strip()
            breed_name = breed_name.strip()
            
            if not species_name or not breed_name:
                continue
            
            # Buscar espécie pelo nome (case insensitive)
            species_id = species_cache.get(species_name.lower())
            if not species_id:
                species_not_found += 1
                continue
            
            # Verificar duplicata no arquivo
            key = (species_id, breed_name.lower())
            if key in breeds_from_file:
                duplicates_in_file += 1
                continue
            
            breeds_from_file.add(key)
            breeds_to_import.append((species_id, breed_name))
        
        # Verificar quais já existem no banco e importar
        imported = 0
        already_exists = 0
        
        for species_id, breed_name in breeds_to_import:
            existing = db.query(Breed).filter(
                Breed.name.ilike(breed_name),
                Breed.species_id == species_id
            ).first()
            if existing:
                already_exists += 1
                continue
            
            # Criar nova raça
            breed = Breed(name=breed_name, species_id=species_id)
            db.add(breed)
            db.flush()
            imported += 1
        
        db.commit()
        
        return {
            "imported": imported,
            "already_exists": already_exists,
            "duplicates_in_file": duplicates_in_file,
            "species_not_found": species_not_found,
            "message": f"Importação concluída: {imported} raças importadas, {already_exists} já existentes, {duplicates_in_file} duplicatas no arquivo, {species_not_found} espécies não encontradas"
        }
    except Exception as e:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Erro ao processar arquivo: {str(e)}"
        )


@router.get("/breeds/export")
async def export_breeds(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Exporta todas as raças para arquivo Excel.
    
    Formato do arquivo:
    - Coluna A: Nome da espécie
    - Coluna B: Nome da raça
    - Sem cabeçalho (pronto para reimportação)
    """
    import openpyxl
    
    breeds = db.query(Breed).join(Species).order_by(Species.name, Breed.name).all()
    
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "Raças"
    
    for row_num, b in enumerate(breeds, start=1):
        ws.cell(row=row_num, column=1, value=b.species.name)
        ws.cell(row=row_num, column=2, value=b.name)
    
    # Ajustar largura das colunas
    ws.column_dimensions['A'].width = 30
    ws.column_dimensions['B'].width = 40
    
    # Salvar em memória
    output = BytesIO()
    wb.save(output)
    output.seek(0)
    
    return StreamingResponse(
        output,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": "attachment; filename=racas.xlsx"}
    )
