// Copyright, trademark and contact line at the bottom of every page.
// The year comes from the clock, so it renews itself every January.
const OWNER = 'Rayan Rahmanpour'
const EMAIL = 'rayan.rahpou@gmail.com'

export function LegalFoot() {
  return (
    <footer className="legal-foot">
      <p>
        © {new Date().getFullYear()} Lingo3™, {OWNER}. All rights reserved. Lingo3 is a trademark of {OWNER}.
      </p>
      <p dir="ltr">
        Contact us: <a href={`mailto:${EMAIL}`}>{EMAIL}</a> · <a href="tel:+46728391403">+46 72 839 14 03</a>
      </p>
    </footer>
  )
}
