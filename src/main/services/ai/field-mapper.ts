export const FAKER_CATALOG: Array<{ placeholder: string; description: string }> = [
  { placeholder: '{{PERSON_first_name}}',         description: 'first name given name nome' },
  { placeholder: '{{PERSON_last_name}}',           description: 'last name family name sobrenome' },
  { placeholder: '{{PERSON_full_name}}',           description: 'full name complete name nome completo' },
  { placeholder: '{{INTERNET_email}}',             description: 'email address electronic mail correio eletronico' },
  { placeholder: '{{PHONE_number}}',               description: 'phone number telephone mobile celular telefone' },
  { placeholder: '{{LOCATION_street_address}}',    description: 'street address home address endereco rua' },
  { placeholder: '{{LOCATION_city}}',              description: 'city town municipality cidade municipio' },
  { placeholder: '{{LOCATION_state}}',             description: 'state province region estado provincia' },
  { placeholder: '{{LOCATION_zip_code}}',          description: 'zip code postal code CEP codigo postal' },
  { placeholder: '{{FINANCE_credit_card_number}}', description: 'credit card number numero cartao credito' },
  { placeholder: '{{FINANCE_account_number}}',     description: 'bank account number conta bancaria agencia' },
  { placeholder: '{{INTERNET_password}}',          description: 'password secret senha credencial acesso' },
  { placeholder: '{{INTERNET_user_name}}',         description: 'username login user handle usuario' },
  { placeholder: '{{DATE_birth_date}}',            description: 'date of birth birthday data nascimento' },
  { placeholder: '{{FINANCE_amount}}',             description: 'amount value money currency valor dinheiro' },
  { placeholder: '{{LOREM_sentence}}',             description: 'message comment text observation mensagem' },
  { placeholder: '{{FINANCE_routing_number}}',     description: 'routing number swift code banco agencia' },
  { placeholder: '{{PERSON_cpf}}',                 description: 'CPF documento brasileiro cadastro pessoa fisica' },
  { placeholder: '{{FINANCE_pin}}',                description: 'PIN security code codigo seguranca senha numerica' },
  { placeholder: '{{INTERNET_url}}',               description: 'website URL address link site web' },
  { placeholder: '{{LOCATION_country}}',           description: 'country nation pais nacao' },
  { placeholder: '{{FINANCE_iban}}',               description: 'IBAN bank account international number conta internacional' },
]

export const FAKER_PLACEHOLDERS = FAKER_CATALOG.map((c) => c.placeholder)

export let FAKER_CATEGORY_EMBEDDINGS: Array<{ placeholder: string; vector: number[] }> = []

export async function precomputeEmbeddings(embedFn: (text: string) => Promise<number[]>) {
  FAKER_CATEGORY_EMBEDDINGS = await Promise.all(
    FAKER_CATALOG.map(async ({ placeholder, description }) => ({
      placeholder,
      vector: await embedFn(description),
    }))
  )
}
