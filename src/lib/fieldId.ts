/** id de DOM estable para un campo de RHF (`emergencyContact.phone` → `f-emergencyContact-phone`). */
export function fieldId(name: string): string {
  return `f-${name.replace(/\./g, '-')}`
}
