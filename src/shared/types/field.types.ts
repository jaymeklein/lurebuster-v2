export interface FormField {
  name: string
  id?: string
  type: string
  placeholder?: string
  label?: string
  ariaLabel?: string
  required: boolean
  options?: string[]  // populated for <select> elements
}

export interface FieldMapping {
  field: FormField
  placeholder: string
  confidence: number
  alternatives: Array<{ placeholder: string; confidence: number }>
}
