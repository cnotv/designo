// A one page PDF saying "Hello PDF", written by hand so a story has a file to choose.
const PDF_SOURCE = `%PDF-1.4
1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj
2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj
3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>endobj
4 0 obj<</Length 42>>stream
BT /F1 18 Tf 20 100 Td (Hello PDF) Tj ET
endstream endobj
5 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj
trailer<</Root 1 0 R>>
%%EOF
`

/**
 * The file a story picks.
 * @param name - The file's name.
 * @returns The PDF as a file.
 */
export const pdfFile = (name = 'letter.pdf'): File =>
  new File([PDF_SOURCE], name, { type: 'application/pdf' })
