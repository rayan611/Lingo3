// Copyright and trademark line plus the owner's contact details.
// The year comes from the clock, so it renews itself every January.
export const OWNER = 'Rayan Rahmanpour'
export const OWNER_EMAIL = 'rayan.rahpou@gmail.com'
export const OWNER_PHONE = '+46728391403'
export const OWNER_PHONE_SHOWN = '+46 72 839 14 03'

export function Copyright() {
  return (
    <p className="legal-line">
      © {new Date().getFullYear()} Lingo3™, {OWNER}. All rights reserved. Lingo3 is a trademark of {OWNER}.
    </p>
  )
}

export function OwnerContact() {
  return (
    <p className="legal-line" dir="ltr">
      {OWNER} · <a href={`mailto:${OWNER_EMAIL}`}>{OWNER_EMAIL}</a> · <a href={`tel:${OWNER_PHONE}`}>{OWNER_PHONE_SHOWN}</a>
    </p>
  )
}
