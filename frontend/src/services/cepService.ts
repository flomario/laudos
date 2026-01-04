/**
 * LAUDSIS - CEP Service
 * Integração com ViaCEP para busca de endereços
 */

export interface AddressData {
    cep: string
    logradouro: string
    complemento: string
    bairro: string
    localidade: string  // cidade
    uf: string
    erro?: boolean
}

/**
 * Busca endereço pelo CEP usando ViaCEP API
 * @param cep CEP com ou sem formatação
 * @returns Dados do endereço ou null se não encontrado
 */
export async function fetchAddressByCEP(cep: string): Promise<AddressData | null> {
    const numbers = cep.replace(/\D/g, '')

    if (numbers.length !== 8) {
        return null
    }

    try {
        const response = await fetch(`https://viacep.com.br/ws/${numbers}/json/`)
        const data: AddressData = await response.json()

        if (data.erro) {
            return null
        }

        return data
    } catch (error) {
        console.error('Erro ao buscar CEP:', error)
        return null
    }
}
