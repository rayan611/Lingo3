// Keeps the year in the showcase footer current: elements with class "cr-year" show this year.
for (const e of document.querySelectorAll('.cr-year')) e.textContent = String(new Date().getFullYear())
