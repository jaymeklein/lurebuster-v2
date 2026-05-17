export interface FieldFillRequest {
  fieldName: string
  placeholder: string // e.g. '{{INTERNET_email}}'
}

export interface FillRecord extends FieldFillRequest {
  fakerType: string   // e.g. 'INTERNET_email'
  filledValue: string // actual generated value, e.g. 'john@example.com'
}

export interface CapturedSubmission {
  url: string
  method: string
  headers: Record<string, string>
  cookies: string     // serialised as "k=v; k2=v2"
  body: string        // with {{PLACEHOLDER}} substituted back in
  contentType: string
}
