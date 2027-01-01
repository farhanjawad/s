#set page(paper: "a4", margin: 0mm)
#set text(font: "Kalpurush")
#let serial = {{SERIAL_JSON}}
#let qr_image_path = {{QR_IMAGE_PATH_JSON}}
#let background_image_path = {{BACKGROUND_IMAGE_PATH_JSON}}

#place(top + left, dx: 0mm, dy: 0mm)[
  #image(background_image_path, width: 210mm, height: 297mm)
]
#place(top + left, dx: 155mm, dy: 15mm)[
  #image(qr_image_path, width: 40mm)
]
#place(top + left, dx: 18mm, dy: 25mm)[
  #text(size: 8pt, weight: "bold")[Serial: #serial]
]
