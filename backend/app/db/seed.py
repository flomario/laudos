"""
LAUDSIS - Database Seeder
Script para popular o banco com dados iniciais
"""

from app.db.database import SessionLocal
from app.models import Species, Breed, User, UserType, Setting
import bcrypt


def hash_password(password: str) -> str:
    """Gera hash bcrypt da senha."""
    return bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')


def seed_species_and_breeds(db):
    """Popular espécies e raças."""
    print("📋 Populando espécies e raças...")
    
    # Espécies e suas raças
    species_data = {
        "Canina": [
            "SRD (Sem Raça Definida)", "Labrador Retriever", "Golden Retriever",
            "Bulldog", "Pastor Alemão", "Poodle", "Beagle", "Rottweiler",
            "Yorkshire Terrier", "Boxer", "Dachshund", "Shih Tzu",
            "Husky Siberiano", "Doberman", "Chihuahua", "Pit Bull",
            "Border Collie", "Maltês", "Cocker Spaniel", "Buldogue Francês",
        ],
        "Felina": [
            "SRD (Sem Raça Definida)", "Persa", "Siamês", "Maine Coon",
            "Ragdoll", "Bengal", "Abissínio", "British Shorthair",
            "Sphynx", "Scottish Fold", "Birmanês", "Angorá",
        ],
        "Ave": [
            "Calopsita", "Periquito", "Papagaio", "Canário",
            "Agapornis", "Cacatua", "Arara", "Tucano",
        ],
        "Réptil": [
            "Jabuti", "Tartaruga", "Iguana", "Gecko",
            "Jiboia", "Corn Snake", "Camaleão",
        ],
        "Roedor": [
            "Hamster", "Coelho", "Porquinho da Índia", "Chinchila",
            "Rato Twister", "Gerbil",
        ],
        "Equina": [
            "SRD (Sem Raça Definida)", "Quarto de Milha", "Mangalarga",
            "Árabe", "Crioulo", "Paint Horse",
        ],
        "Bovina": [
            "SRD (Sem Raça Definida)", "Nelore", "Angus", "Hereford",
            "Gir", "Holandês", "Jersey",
        ],
        "Outra": [
            "Não especificado",
        ],
    }
    
    for species_name, breeds in species_data.items():
        # Verificar se espécie já existe
        species = db.query(Species).filter(Species.name == species_name).first()
        if not species:
            species = Species(name=species_name)
            db.add(species)
            db.flush()  # Para obter o ID
            print(f"  ✅ Espécie criada: {species_name}")
        
        # Adicionar raças
        for breed_name in breeds:
            existing = db.query(Breed).filter(
                Breed.name == breed_name,
                Breed.species_id == species.id
            ).first()
            if not existing:
                breed = Breed(name=breed_name, species_id=species.id)
                db.add(breed)
    
    db.commit()
    print("  ✅ Espécies e raças populadas!")


def seed_super_admin(db):
    """Criar usuário super administrador padrão."""
    print("👤 Criando super administrador...")
    
    # Verificar se já existe
    existing = db.query(User).filter(User.username == "admin").first()
    if existing:
        print("  ⏭️  Super admin já existe, pulando...")
        return
    
    admin = User(
        name="Administrador",
        username="admin",
        email="admin@example.com",
        password=hash_password("troque-esta-senha"),  # Senha inicial: troque-esta-senha
        user_type=UserType.SUPER,
        is_active=True,
        must_change_password=True,  # Forçar troca na primeira vez
    )
    db.add(admin)
    db.commit()
    print("  ✅ Super admin criado! (usuário: admin, senha: troque-esta-senha)")


def seed_settings(db):
    """Popular configurações padrão do sistema."""
    print("⚙️  Populando configurações...")
    
    default_settings = [
        # Storage
        ("storage", "driver", "local", "string", "Driver de armazenamento"),
        ("storage", "local_path", "/app/uploads", "string", "Caminho local para uploads"),
        
        # reCAPTCHA
        ("recaptcha", "enabled", "false", "boolean", "reCAPTCHA habilitado"),
        ("recaptcha", "site_key", "", "string", "Site Key do reCAPTCHA"),
        ("recaptcha", "secret_key", "", "string", "Secret Key do reCAPTCHA"),
        
        # Sistema
        ("system", "session_timeout", "60", "integer", "Timeout da sessão (minutos)"),
        ("system", "protocol_format", "YYYYMMDD-NNNNN", "string", "Formato do protocolo"),
    ]
    
    for group, key, value, type_, label in default_settings:
        existing = db.query(Setting).filter(
            Setting.group == group,
            Setting.key == key
        ).first()
        if not existing:
            setting = Setting(
                group=group,
                key=key,
                value=value,
                type=type_,
                label=label,
            )
            db.add(setting)
    
    db.commit()
    print("  ✅ Configurações populadas!")


def run_seed():
    """Executar todos os seeders."""
    print("\n🌱 Iniciando seed do banco de dados...\n")
    
    db = SessionLocal()
    try:
        seed_species_and_breeds(db)
        seed_super_admin(db)
        seed_settings(db)
        print("\n✅ Seed concluído com sucesso!\n")
    except Exception as e:
        print(f"\n❌ Erro durante seed: {e}\n")
        db.rollback()
        raise
    finally:
        db.close()


if __name__ == "__main__":
    run_seed()
