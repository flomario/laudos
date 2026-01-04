/**
 * LAUDSIS - Shared Validators & Formatters
 * Funções reutilizáveis para formatação e validação de dados
 */

// ============================================
// FORMATAÇÃO
// ============================================

/**
 * Formata CPF: XXX.XXX.XXX-XX
 */
export const formatCPF = (value: string): string => {
    const numbers = value.replace(/\D/g, '')
    return numbers
        .replace(/(\d{3})(\d)/, '$1.$2')
        .replace(/(\d{3})(\d)/, '$1.$2')
        .replace(/(\d{3})(\d{1,2})$/, '$1-$2')
        .slice(0, 14)
}

/**
 * Formata telefone: (XX) XXXXX-XXXX ou (XX) XXXX-XXXX
 */
export const formatPhone = (value: string): string => {
    const numbers = value.replace(/\D/g, '')
    if (numbers.length <= 10) {
        return numbers
            .replace(/^(\d{2})(\d)/, '($1) $2')
            .replace(/(\d{4})(\d)/, '$1-$2')
            .slice(0, 14)
    } else {
        return numbers
            .replace(/^(\d{2})(\d)/, '($1) $2')
            .replace(/(\d{5})(\d)/, '$1-$2')
            .slice(0, 15)
    }
}

/**
 * Formata CEP: XXXXX-XXX
 */
export const formatCEP = (value: string): string => {
    const numbers = value.replace(/\D/g, '')
    return numbers
        .replace(/^(\d{5})(\d)/, '$1-$2')
        .slice(0, 9)
}

/**
 * Formata apenas números
 */
export const onlyNumbers = (value: string): string => {
    return value.replace(/\D/g, '')
}

// ============================================
// VALIDAÇÃO
// ============================================

/**
 * Valida CPF usando algoritmo oficial
 */
export const validateCPF = (cpf: string): boolean => {
    const numbers = cpf.replace(/\D/g, '')
    if (numbers.length !== 11) return false
    if (/^(\d)\1+$/.test(numbers)) return false

    let sum = 0
    for (let i = 0; i < 9; i++) sum += parseInt(numbers[i]) * (10 - i)
    let remainder = (sum * 10) % 11
    if (remainder === 10 || remainder === 11) remainder = 0
    if (remainder !== parseInt(numbers[9])) return false

    sum = 0
    for (let i = 0; i < 10; i++) sum += parseInt(numbers[i]) * (11 - i)
    remainder = (sum * 10) % 11
    if (remainder === 10 || remainder === 11) remainder = 0
    return remainder === parseInt(numbers[10])
}

/**
 * Valida formato de email
 */
export const validateEmail = (email: string): boolean => {
    const regex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    return regex.test(email)
}

/**
 * Valida CEP (8 dígitos)
 */
export const validateCEP = (cep: string): boolean => {
    const numbers = cep.replace(/\D/g, '')
    return numbers.length === 8
}

// ============================================
// CONSTANTES
// ============================================

/**
 * Lista de UFs brasileiras
 */
export const UF_STATES = [
    'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO',
    'MA', 'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI',
    'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO'
] as const

/**
 * Lista de órgãos emissores de documentos
 */
export const DOC_ISSUERS = [
    'SSP',      // Secretaria de Segurança Pública
    'DETRAN',   // Departamento de Trânsito
    'PC',       // Polícia Civil
    'PM',       // Polícia Militar
    'IFP',      // Instituto Félix Pacheco
    'ITEP',     // Instituto Técnico-Científico de Perícia
    'DGPC',     // Delegacia Geral de Polícia Civil
    'DPT',      // Departamento de Polícia Técnica
    'IPF',      // Instituto de Polícia Federal
    'SDS',      // Secretaria de Defesa Social
    'SESP',     // Secretaria de Estado de Segurança Pública
    'SEJUSP',   // Secretaria de Estado de Justiça e Segurança Pública
    'SSPDS',    // Secretaria de Segurança Pública e Defesa Social
    'CREA',     // Conselho Regional de Engenharia
    'CRM',      // Conselho Regional de Medicina
    'CRMV',     // Conselho Regional de Medicina Veterinária
    'OAB',      // Ordem dos Advogados do Brasil
] as const

export type UF = typeof UF_STATES[number]
export type DocIssuer = typeof DOC_ISSUERS[number]
