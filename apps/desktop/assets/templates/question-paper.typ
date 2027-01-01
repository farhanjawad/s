#set text(font: "Kalpurush")

#let serial = {{SERIAL_JSON}}
#let question_body = {{QUESTION_BODY_JSON}}
#let qr_image_path = {{QR_IMAGE_PATH_JSON}}

#set page(paper: "a4", margin: 0mm)
#align(center)[#text(size: 18pt, weight: "bold")[Scientica Examination]]
#place(top + left, dx: 18mm, dy: 28mm)[
  #text(size: 9pt, weight: "bold")[Serial: #serial]
]
#place(top + left, dx: 155mm, dy: 15mm)[
  #image(qr_image_path, width: 40mm)
]
#place(top + left, dx: 18mm, dy: 65mm)[#text(question_body)]
