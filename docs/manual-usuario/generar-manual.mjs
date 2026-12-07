import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { jsPDF } from 'jspdf'

const here = dirname(fileURLToPath(import.meta.url))
const root = resolve(here, '..', '..')
const screenshots = resolve(here, 'capturas')
const output = resolve(here, "Manual de Usuario - Mandy's POS.pdf")
const pdf = new jsPDF({ unit: 'mm', format: 'a4', compress: true })

const pageWidth = 210
const pageHeight = 297
const left = 16
const right = 194
const contentWidth = right - left
const colors = {
  red: [200, 75, 49],
  redDark: [151, 58, 38],
  dark: [45, 36, 36],
  gold: [217, 155, 67],
  cream: [245, 242, 235],
  pale: [251, 242, 241],
  gray: [102, 98, 93],
  line: [223, 220, 213],
  white: [255, 255, 255],
  green: [61, 120, 83],
}

const logo = pngData(resolve(screenshots, 'logo-hires.png'))
const captures = {
  login: pngData(resolve(screenshots, 'inicio-sesion-recorte.png')),
  menu: pngData(resolve(screenshots, 'menu-recorte.png')),
  cart: pngData(resolve(screenshots, 'carrito-recorte.png')),
  checkout: pngData(resolve(screenshots, 'checkout-recorte.png')),
}

let pageNumber = 0

function pngData(path) {
  return `data:image/png;base64,${readFileSync(path).toString('base64')}`
}

function setColor(color) {
  pdf.setTextColor(...color)
}

function text(value, x, y, width, size = 9.5, color = colors.dark, style = 'normal') {
  pdf.setFont('helvetica', style)
  pdf.setFontSize(size)
  setColor(color)
  const lines = pdf.splitTextToSize(value, width)
  const step = size * 0.46
  pdf.text(lines, x, y)
  return y + lines.length * step
}

function heading(value, x, y, width = contentWidth) {
  pdf.setFont('helvetica', 'bold')
  pdf.setFontSize(12)
  setColor(colors.redDark)
  pdf.text(value, x, y)
  pdf.setDrawColor(...colors.gold)
  pdf.setLineWidth(0.7)
  pdf.line(x, y + 2.2, Math.min(x + 18, x + width), y + 2.2)
  return y + 8
}

function bullets(items, x, y, width, size = 9.2, gap = 2.2) {
  for (const item of items) {
    pdf.setFillColor(...colors.red)
    pdf.circle(x + 1, y - 1.1, 0.7, 'F')
    y = text(item, x + 5, y, width - 5, size) + gap
  }
  return y
}

function numbered(items, x, y, width, size = 9.2, gap = 2.4) {
  items.forEach((item, index) => {
    pdf.setFillColor(...colors.red)
    pdf.circle(x + 2.2, y - 1.2, 2.2, 'F')
    pdf.setFont('helvetica', 'bold')
    pdf.setFontSize(8)
    pdf.setTextColor(...colors.white)
    pdf.text(String(index + 1), x + 2.2, y - 0.2, { align: 'center' })
    y = text(item, x + 8, y, width - 8, size) + gap
  })
  return y
}

function callout(title, body, x, y, width, fill = colors.pale) {
  const bodyLines = pdf.splitTextToSize(body, width - 12)
  const height = 12 + bodyLines.length * 4.1
  pdf.setFillColor(...fill)
  pdf.setDrawColor(...colors.line)
  pdf.roundedRect(x, y, width, height, 3, 3, 'FD')
  pdf.setFont('helvetica', 'bold')
  pdf.setFontSize(9.5)
  pdf.setTextColor(...colors.redDark)
  pdf.text(title, x + 6, y + 7)
  text(body, x + 6, y + 12, width - 12, 8.6, colors.dark)
  return y + height + 4
}

function card(title, body, x, y, width, fill = colors.white) {
  const lines = pdf.splitTextToSize(body, width - 12)
  const height = 14 + lines.length * 4.3
  pdf.setFillColor(...fill)
  pdf.setDrawColor(...colors.line)
  pdf.roundedRect(x, y, width, height, 3, 3, 'FD')
  pdf.setFont('helvetica', 'bold')
  pdf.setFontSize(9.5)
  pdf.setTextColor(...colors.dark)
  pdf.text(title, x + 6, y + 7)
  text(body, x + 6, y + 12, width - 12, 8.5, colors.gray)
  return height
}

function imageFigure(data, caption, x, y, maxWidth, maxHeight) {
  const props = pdf.getImageProperties(data)
  const scale = Math.min(maxWidth / props.width, maxHeight / props.height)
  const width = props.width * scale
  const height = props.height * scale
  const imageX = x + (maxWidth - width) / 2
  pdf.setFillColor(...colors.white)
  pdf.setDrawColor(...colors.line)
  pdf.roundedRect(imageX - 1.2, y - 1.2, width + 2.4, height + 8.5, 2, 2, 'FD')
  pdf.addImage(data, 'PNG', imageX, y, width, height)
  pdf.setFont('helvetica', 'normal')
  pdf.setFontSize(7.5)
  pdf.setTextColor(...colors.gray)
  pdf.text(caption, x + maxWidth / 2, y + height + 5, { align: 'center' })
  return y + height + 10
}

function startPage(section, title, subtitle) {
  if (pageNumber > 0) pdf.addPage()
  pageNumber += 1
  pdf.setFillColor(...colors.white)
  pdf.rect(0, 0, pageWidth, pageHeight, 'F')
  pdf.setFillColor(...colors.red)
  pdf.rect(0, 0, pageWidth, 8, 'F')
  pdf.addImage(logo, 'PNG', left, 14, 17, 7.5)
  pdf.setFont('helvetica', 'bold')
  pdf.setFontSize(8)
  pdf.setTextColor(...colors.redDark)
  pdf.text("MANDY'S POS  |  MANUAL DE USUARIO", right, 19, { align: 'right' })
  pdf.setFont('helvetica', 'bold')
  pdf.setFontSize(8)
  pdf.setTextColor(...colors.gold)
  pdf.text(section.toUpperCase(), left, 33)
  pdf.setFont('helvetica', 'bold')
  pdf.setFontSize(19)
  pdf.setTextColor(...colors.dark)
  pdf.text(title, left, 42)
  text(subtitle, left, 49, contentWidth, 8.6, colors.gray)
  pdf.setDrawColor(...colors.line)
  pdf.setLineWidth(0.35)
  pdf.line(left, 55, right, 55)
  pdf.setDrawColor(...colors.line)
  pdf.line(left, 283, right, 283)
  pdf.setFont('helvetica', 'normal')
  pdf.setFontSize(7.5)
  pdf.setTextColor(...colors.gray)
  pdf.text("Mandy's POS - Guía de consulta", left, 289)
  pdf.text(`${pageNumber}`, right, 289, { align: 'right' })
}

function table(rows, x, y, widths, fontSize = 8.2) {
  const rowHeight = 11
  let currentY = y
  rows.forEach((row, rowIndex) => {
    const fill = rowIndex === 0 ? colors.redDark : (rowIndex % 2 === 0 ? colors.cream : colors.white)
    pdf.setFillColor(...fill)
    pdf.rect(x, currentY - 5, widths.reduce((a, b) => a + b, 0), rowHeight, 'F')
    let currentX = x + 3
    row.forEach((value, columnIndex) => {
      pdf.setFont('helvetica', rowIndex === 0 ? 'bold' : 'normal')
      pdf.setFontSize(fontSize)
      pdf.setTextColor(...(rowIndex === 0 ? colors.white : colors.dark))
      const lines = pdf.splitTextToSize(value, widths[columnIndex] - 6)
      pdf.text(lines.slice(0, 2), currentX, currentY)
      currentX += widths[columnIndex]
    })
    currentY += rowHeight
  })
  return currentY + 2
}

function browserFrame(title, x, y, width, height) {
  pdf.setFillColor(...colors.white)
  pdf.setDrawColor(...colors.line)
  pdf.roundedRect(x, y, width, height, 3, 3, 'FD')
  pdf.setFillColor(...colors.dark)
  pdf.roundedRect(x + 1, y + 1, width - 2, 10, 2, 2, 'F')
  pdf.setFillColor(...colors.red)
  pdf.circle(x + 5, y + 6, 1, 'F')
  pdf.setFillColor(...colors.gold)
  pdf.circle(x + 9, y + 6, 1, 'F')
  pdf.setFillColor(...colors.green)
  pdf.circle(x + 13, y + 6, 1, 'F')
  pdf.setFont('helvetica', 'bold')
  pdf.setFontSize(6.6)
  pdf.setTextColor(...colors.white)
  pdf.text('ESQUEMA REFERENCIAL  ·  NO ES CAPTURA REAL', x + 17, y + 7)
  pdf.setFillColor(...colors.cream)
  pdf.rect(x + 1, y + 11, width - 2, height - 12, 'F')
  pdf.setFont('helvetica', 'bold')
  pdf.setFontSize(8)
  pdf.setTextColor(...colors.dark)
  pdf.text(title, x + 5, y + 17)
  return { x: x + 4, y: y + 20, width: width - 8, height: height - 24 }
}

function screenField(label, value, x, y, width) {
  pdf.setFont('helvetica', 'bold')
  pdf.setFontSize(6.7)
  pdf.setTextColor(...colors.gray)
  pdf.text(label, x, y)
  pdf.setFillColor(...colors.white)
  pdf.setDrawColor(...colors.line)
  pdf.roundedRect(x, y + 2, width, 7, 1.5, 1.5, 'FD')
  pdf.setFont('helvetica', 'normal')
  pdf.setFontSize(7)
  pdf.setTextColor(...colors.dark)
  pdf.text(value, x + 3, y + 6.8)
}

function adminNavigationFigure(x, y, width, height) {
  const frame = browserFrame('Inicio · Administrador', x, y, width, height)
  const sidebarWidth = 45
  pdf.setFillColor(...colors.white)
  pdf.rect(frame.x, frame.y, sidebarWidth, frame.height, 'F')
  pdf.setFont('helvetica', 'bold')
  pdf.setFontSize(6.2)
  pdf.setTextColor(...colors.gray)
  pdf.text('MÓDULOS DE SERVICIO', frame.x + 3, frame.y + 5)
  const modules = [
    'Inicio', 'Productos', 'Platillos', 'Combos', 'Almacén', 'Sucursales',
    'Clientes', 'Caja', 'Órdenes', 'Ventas', 'Cocina',
  ]
  modules.forEach((module, index) => {
    const rowY = frame.y + 10 + index * 6.1
    if (module === 'Inicio') {
      pdf.setFillColor(...colors.pale)
      pdf.roundedRect(frame.x + 1, rowY - 3.3, sidebarWidth - 2, 5.2, 1, 1, 'F')
    }
    pdf.setFont('helvetica', module === 'Inicio' ? 'bold' : 'normal')
    pdf.setFontSize(7)
    pdf.setTextColor(...(module === 'Inicio' ? colors.redDark : colors.dark))
    pdf.text(module, frame.x + 4, rowY)
  })

  const contentX = frame.x + sidebarWidth + 5
  const contentWidth = frame.width - sidebarWidth - 10
  pdf.setFont('helvetica', 'bold')
  pdf.setFontSize(10)
  pdf.setTextColor(...colors.dark)
  pdf.text('Panel de administración', contentX, frame.y + 9)
  text('El menú completo depende de los permisos vigentes de la cuenta.', contentX, frame.y + 16, contentWidth, 7, colors.gray)
  const cards = [
    ['Catálogos', 'Productos · Platillos · Combos · Sucursales · Clientes'],
    ['Operación', 'Almacén · Caja · Órdenes · Ventas · Cocina'],
    ['Cuenta', 'Nombre, rol y cierre de sesión en el pie del menú'],
  ]
  let cardY = frame.y + 25
  for (const [title, body] of cards) {
    pdf.setFillColor(...colors.white)
    pdf.setDrawColor(...colors.line)
    pdf.roundedRect(contentX, cardY, contentWidth, 15, 2, 2, 'FD')
    pdf.setFont('helvetica', 'bold')
    pdf.setFontSize(7.5)
    pdf.setTextColor(...colors.redDark)
    pdf.text(title, contentX + 3, cardY + 5)
    text(body, contentX + 3, cardY + 10, contentWidth - 6, 6.5, colors.gray)
    cardY += 18
  }
}

function productFormFigure(x, y, width, height) {
  const frame = browserFrame('Productos · Agregar producto', x, y, width, height)
  const fieldX = frame.x + 5
  const fieldWidth = frame.width - 10
  screenField('Nombre del producto *', 'Ej. Café molido', fieldX, frame.y + 5, fieldWidth)
  screenField('Unidad de medida *', 'Selecciona una unidad', fieldX, frame.y + 20, fieldWidth)
  pdf.setFillColor(...colors.white)
  pdf.setDrawColor(...colors.line)
  pdf.roundedRect(fieldX, frame.y + 37, fieldWidth, 10, 2, 2, 'FD')
  pdf.setDrawColor(...colors.red)
  pdf.rect(fieldX + 3, frame.y + 40, 4, 4, 'S')
  pdf.setFont('helvetica', 'normal')
  pdf.setFontSize(6.7)
  pdf.setTextColor(...colors.dark)
  pdf.text('¿Este producto es un insumo?', fieldX + 10, frame.y + 43)
  screenField('Precio de venta * (si no es insumo)', '$ 0.00', fieldX, frame.y + 54, fieldWidth)
  pdf.setFont('helvetica', 'bold')
  pdf.setFontSize(6.7)
  pdf.setTextColor(...colors.gray)
  pdf.text('Imagen *', fieldX, frame.y + 70)
  pdf.setFillColor(...colors.white)
  pdf.setDrawColor(...colors.line)
  pdf.roundedRect(fieldX, frame.y + 72, fieldWidth, 12, 2, 2, 'FD')
  pdf.setFont('helvetica', 'normal')
  pdf.setFontSize(6.7)
  pdf.setTextColor(...colors.gray)
  pdf.text('Seleccionar imagen  ·  PNG / JPEG / WEBP', fieldX + 3, frame.y + 79)
  pdf.setFillColor(...colors.red)
  pdf.roundedRect(fieldX + fieldWidth - 24, frame.y + 91, 24, 8, 2, 2, 'F')
  pdf.setFont('helvetica', 'bold')
  pdf.setFontSize(7)
  pdf.setTextColor(...colors.white)
  pdf.text('Guardar', fieldX + fieldWidth - 12, frame.y + 96.5, { align: 'center' })
}

function posFigure(x, y, width, height) {
  const frame = browserFrame('Caja · Nueva orden', x, y, width, height)
  const gap = 4
  const leftWidth = frame.width * 0.57
  const rightWidth = frame.width - leftWidth - gap
  const leftX = frame.x
  const rightX = leftX + leftWidth + gap
  pdf.setFont('helvetica', 'bold')
  pdf.setFontSize(7.5)
  pdf.setTextColor(...colors.dark)
  pdf.text('Menú', leftX, frame.y + 5)
  const menuRows = [
    ['Combo hamburguesa', '$149.00'],
    ['Hamburguesa clásica', '$99.00'],
    ['Papas', '$39.00'],
    ['Refresco', '$25.00'],
  ]
  menuRows.forEach(([name, price], index) => {
    const rowY = frame.y + 9 + index * 13
    pdf.setFillColor(...colors.white)
    pdf.setDrawColor(...colors.line)
    pdf.roundedRect(leftX, rowY, leftWidth, 11, 1.5, 1.5, 'FD')
    pdf.setFont('helvetica', 'normal')
    pdf.setFontSize(6.5)
    pdf.setTextColor(...colors.dark)
    pdf.text(name, leftX + 3, rowY + 4.5)
    pdf.setTextColor(...colors.gray)
    pdf.text(price, leftX + 3, rowY + 8.5)
    pdf.setFillColor(...colors.red)
    pdf.roundedRect(leftX + leftWidth - 11, rowY + 2, 8, 7, 1.5, 1.5, 'F')
    pdf.setFont('helvetica', 'bold')
    pdf.setFontSize(8)
    pdf.setTextColor(...colors.white)
    pdf.text('+', leftX + leftWidth - 7, rowY + 7.2, { align: 'center' })
  })
  pdf.setFillColor(...colors.white)
  pdf.setDrawColor(...colors.line)
  pdf.roundedRect(rightX, frame.y + 2, rightWidth, frame.height - 4, 2, 2, 'FD')
  pdf.setFont('helvetica', 'bold')
  pdf.setFontSize(7.5)
  pdf.setTextColor(...colors.dark)
  pdf.text('Resumen', rightX + 3, frame.y + 8)
  text('Productos y cantidades', rightX + 3, frame.y + 15, rightWidth - 6, 6.4, colors.gray)
  pdf.setDrawColor(...colors.line)
  pdf.line(rightX + 3, frame.y + 22, rightX + rightWidth - 3, frame.y + 22)
  pdf.setFont('helvetica', 'bold')
  pdf.setFontSize(7)
  pdf.setTextColor(...colors.dark)
  pdf.text('Continuar', rightX + rightWidth / 2, frame.y + frame.height - 8, { align: 'center' })
  pdf.setFillColor(...colors.red)
  pdf.roundedRect(rightX + 3, frame.y + frame.height - 13, rightWidth - 6, 8, 1.5, 1.5, 'F')
  pdf.setTextColor(...colors.white)
  pdf.text('Continuar', rightX + rightWidth / 2, frame.y + frame.height - 7.5, { align: 'center' })
}

function cashCutFigure(x, y, width, height) {
  const frame = browserFrame('Ventas · Corte de caja', x, y, width, height)
  const panelX = frame.x + 8
  const panelWidth = frame.width - 16
  pdf.setFillColor(...colors.white)
  pdf.setDrawColor(...colors.line)
  pdf.roundedRect(panelX, frame.y + 2, panelWidth, frame.height - 4, 3, 3, 'FD')
  pdf.setFont('helvetica', 'bold')
  pdf.setFontSize(10)
  pdf.setTextColor(...colors.dark)
  pdf.text('Corte de caja', panelX + 7, frame.y + 12)
  text('Ingresa el total que contaste en caja.', panelX + 7, frame.y + 19, panelWidth - 14, 7, colors.gray)
  screenField('Total contado', '$ 0.00', panelX + 7, frame.y + 25, panelWidth - 14)
  pdf.setFillColor(...colors.cream)
  pdf.roundedRect(panelX + 7, frame.y + 43, panelWidth - 14, 25, 2, 2, 'F')
  pdf.setFont('helvetica', 'bold')
  pdf.setFontSize(7)
  pdf.setTextColor(...colors.dark)
  pdf.text('Comparación del corte', panelX + 11, frame.y + 50)
  pdf.setFont('helvetica', 'normal')
  pdf.setFontSize(6.8)
  pdf.text('Contado  ·  Esperado  ·  Diferencia', panelX + 11, frame.y + 57)
  pdf.setTextColor(...colors.green)
  pdf.text('Diferencia dentro del margen de $5.', panelX + 11, frame.y + 64)
  pdf.setFillColor(...colors.red)
  pdf.roundedRect(panelX + panelWidth - 36, frame.y + 74, 29, 8, 2, 2, 'F')
  pdf.setFont('helvetica', 'bold')
  pdf.setFontSize(6.7)
  pdf.setTextColor(...colors.white)
  pdf.text('Confirmar corte', panelX + panelWidth - 21.5, frame.y + 79.5, { align: 'center' })
}

function cover() {
  pageNumber = 1
  pdf.setFillColor(...colors.cream)
  pdf.rect(0, 0, pageWidth, pageHeight, 'F')
  pdf.setFillColor(...colors.red)
  pdf.rect(0, 0, pageWidth, 13, 'F')
  pdf.setFillColor(...colors.gold)
  pdf.circle(183, 41, 28, 'F')
  pdf.setFillColor(...colors.pale)
  pdf.circle(24, 246, 32, 'F')
  pdf.setFillColor(...colors.white)
  pdf.roundedRect(19, 39, 172, 201, 12, 12, 'F')
  pdf.addImage(logo, 'PNG', 58, 52, 94, 41.3)
  pdf.setFontSize(31)
  pdf.setTextColor(...colors.dark)
  pdf.text('POS', 105, 110, { align: 'center' })
  pdf.setDrawColor(...colors.gold)
  pdf.setLineWidth(1.2)
  pdf.line(66, 118, 144, 118)
  pdf.setFontSize(16)
  pdf.setTextColor(...colors.redDark)
  pdf.text('MANUAL DE USUARIO', 105, 133, { align: 'center' })
  text('Guía práctica para clientes y personal de sucursal', 44, 145, 122, 10, colors.gray, 'normal')
  pdf.setFillColor(...colors.pale)
  pdf.roundedRect(40, 165, 130, 23, 5, 5, 'F')
  pdf.setFont('helvetica', 'bold')
  pdf.setFontSize(9)
  pdf.setTextColor(...colors.dark)
  pdf.text('CATÁLOGOS  |  ALMACÉN  |  VENTAS Y PEDIDOS', 105, 179, { align: 'center' })
  pdf.setFont('helvetica', 'normal')
  pdf.setFontSize(9)
  pdf.setTextColor(...colors.gray)
  const editionDate = new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date())
  pdf.text(`Edición: ${editionDate}`, 105, 207, { align: 'center' })
  pdf.setFontSize(8)
  pdf.text('Documento de apoyo basado en las funciones presentes en la aplicación.', 105, 263, { align: 'center' })
}

cover()

startPage('01 - Conoce el sistema', 'Descripción general', "Qué resuelve Mandy's POS y quiénes utilizan cada módulo.")
let y = 63
y = heading('Objetivo', left, y)
y = text("Mandy's POS centraliza la administración de un restaurante y el flujo de pedidos: publica el menú, organiza productos e inventario y conecta la toma de órdenes con caja, ventas y cocina.", left, y, contentWidth, 9.4) + 7
y = heading('Alcance funcional', left, y)
const featureCards = [
  ['Menú y pedidos', 'Consulta productos, platillos y combos; el cliente arma un carrito y envía un pedido para recoger y pagar en sucursal.'],
  ['Catálogos', 'Administración de productos, platillos, combos y sucursales; consulta y mantenimiento de clientes, según el rol.'],
  ['Operación', 'Caja, órdenes por cobrar, historial de ventas, corte y conciliación de caja, movimientos de almacén y comandas.'],
  ['Cuenta de cliente', 'Registro, acceso, actualización de perfil, cambio de contraseña y consulta de puntos acumulados/disponibles.'],
]
for (let index = 0; index < featureCards.length; index += 2) {
  const leftWidth = 86
  const rightWidth = 86
  const height = Math.max(
    card(featureCards[index][0], featureCards[index][1], left, y, leftWidth, colors.cream),
    card(featureCards[index + 1][0], featureCards[index + 1][1], left + 92, y, rightWidth, colors.cream),
  )
  y += height + 5
}
y = heading('Perfiles del sistema', left, y)
table([
  ['Perfil', 'Uso habitual en la interfaz'],
  ['Administrador', 'Catálogos, almacén, caja, órdenes, ventas, cocina y usuarios/clientes.'],
  ['Gerente de Operaciones', 'Consulta de productos/inventario; catálogos de platillos, combos, sucursales; ventas.'],
  ['Gerente de Sucursal', 'Ventas de su sucursal, corte de caja y consulta de clientes.'],
  ['Almacén Central / Almacén', 'Productos y/o inventario; los permisos dependen del tipo de encargado.'],
  ['Cajero / Jefe de Cocina', 'Caja y órdenes / comandas de cocina, respectivamente.'],
  ['Cliente', 'Menú público, cuenta, carrito y pedido en línea.'],
], left, y + 1, [54, 124], 7.8)
text('El acceso efectivo depende del rol asignado y de los permisos del servidor. Algunos perfiles solo ven opciones autorizadas.', left, 271, contentWidth, 7.6, colors.gray)

startPage('02 - Requisitos y acceso', 'Antes de iniciar sesión', 'Use la dirección web habilitada por la empresa o por el administrador del sistema.')
y = 63
const colW = 82
y = heading('Requisitos de acceso', left, y)
y = bullets([
  'Navegador recomendado: versión reciente de Google Chrome o Microsoft Edge. Otros navegadores no tienen una matriz de compatibilidad publicada.',
  'Conexión a internet estable para comunicarse con el servicio del sistema.',
  'Cuenta vigente y contraseña asignada. El personal debe pedir sus credenciales al administrador responsable.',
  'Para registrarse como cliente se requiere correo electrónico; la contraseña debe tener al menos 8 caracteres.',
], left, y, colW, 8.7, 2.8)
y += 2
y = heading('Iniciar sesión', left, y)
y = numbered([
  "Abra la dirección de Mandy's POS y seleccione Iniciar sesión o Acceder.",
  'Escriba su correo electrónico o usuario y la contraseña.',
  'Use el ícono del ojo para comprobar la contraseña si lo necesita.',
  'Pulse Iniciar sesión. El personal entra al panel; la cuenta Cliente vuelve al menú público.',
], left, y, colW, 8.6, 2.5)
callout('Cliente nuevo', 'En el acceso seleccione Crear cuenta. Complete nombre, apellidos, correo y contraseña; confirme la contraseña antes de enviar.', left, y + 2, colW, colors.cream)
imageFigure(captures.login, 'Captura real: formulario de acceso.', 107, 62, 86, 164)
text('No se incluyen cuentas de demostración. No comparta contraseñas ni las anote junto a la terminal.', left, 266, contentWidth, 8, colors.redDark, 'bold')

startPage('03 - Navegación', 'Desplazarse y cerrar sesión', 'La barra lateral organiza los módulos y se adapta a los permisos de la cuenta.')
y = 63
y = heading('Navegación del personal', left, y)
y = numbered([
  'Después de acceder, la página Inicio resume el punto de entrada.',
  'Elija un módulo en la barra lateral: Inicio, Productos, Platillos, Combos, Almacén, Sucursales, Clientes, Caja, Órdenes, Ventas o Cocina.',
  'La barra lateral se puede contraer o expandir con la flecha lateral. El módulo seleccionado queda resaltado.',
  'Los menús y botones cambian según el rol. Si una opción no aparece, solicite al administrador confirmar los permisos.',
], left, y, contentWidth, 9, 2.3)
y += 2
y = heading('Cerrar sesión', left, y)
y = numbered([
  'Pulse el icono de salida en el panel de usuario, al pie de la barra lateral.',
  'En el aviso, elija Cerrar sesión para terminar ahora.',
  'El aviso también cierra la sesión automáticamente tras 10 segundos; elija Permanecer o la X para cancelar el conteo.',
  'Al finalizar, se vuelve al formulario de acceso. Cierre sesión antes de dejar el equipo.',
], left, y, contentWidth, 9, 2.3)
callout('Sesión vencida', 'Si el sistema devuelve al acceso, vuelva a iniciar sesión. La aplicación conserva la dirección solicitada para regresar cuando sea posible.', left, y + 2, contentWidth, colors.cream)
y = heading('Navegación del cliente', left, y + 38)
bullets([
  'El menú público permite cambiar la sucursal, buscar en el menú y abrir el carrito.',
  'Acceder lleva a iniciar sesión; crear una cuenta registra un cliente.',
  'Mi cuenta permite editar datos personales, cambiar contraseña y consultar puntos.',
], left, y, contentWidth, 9, 2.2)

startPage('03 - Navegación', 'Recorrido del Administrador', 'El perfil Administrador tiene el menú más amplio definido en la aplicación. Esta vista es un esquema, no una captura autenticada.')
y = 63
y = numbered([
  'Inicie sesión con una cuenta Administrador autorizada; al entrar, use Inicio como punto de partida.',
  'Elija un módulo en el menú lateral. La opción activa se resalta; use la flecha para contraer o expandir la barra.',
  'Para salir, abra el control de usuario al pie del menú y confirme Cerrar sesión.',
], left, y, contentWidth, 8.8, 2.1)
adminNavigationFigure(left, 91, contentWidth, 126)
callout('Menú que puede consultar', 'Inicio, Productos, Platillos, Combos, Almacén, Sucursales, Clientes, Caja, Órdenes, Ventas y Cocina. Las opciones visibles también dependen de la autorización vigente del servidor.', left, 224, contentWidth, colors.cream)
text('No se utilizó una cuenta administrativa ni se simularon credenciales: el esquema reproduce únicamente los módulos visibles definidos para el rol en la aplicación.', left, 264, contentWidth, 8, colors.gray)

startPage('04 - Catálogos', 'Consulta y operaciones CRUD', 'Los botones y campos pueden variar; la secuencia siguiente aplica a los catálogos que permiten mantenimiento.')
y = 63
y = heading('Alta, consulta, modificación y eliminación', left, y)
const crud = [
  ['Alta', 'Entre al catálogo y pulse Agregar. Complete los campos obligatorios, revise unidad, precio, receta o composición y seleccione imagen cuando aplique. Pulse Guardar.'],
  ['Consulta', 'Use la búsqueda y el filtro/ordenamiento. Confirme nombre, estado, precio y unidad; use la paginación para ver más resultados. Limpiar restablece los filtros.'],
  ['Modificación', 'En la fila correcta pulse Editar, cambie solo los datos necesarios y guarde. Verifique el aviso de confirmación y que la lista muestre el nuevo valor.'],
  ['Eliminación', 'Pulse Eliminar, compruebe el nombre del registro y confirme solamente si corresponde. Algunos diálogos solicitan una razón adicional.'],
]
for (const [title, body] of crud) {
  const height = card(title, body, left, y, contentWidth, colors.cream)
  y += height + 4
}
y = heading('Ejemplo: dar de alta un producto', left, y + 1)
y = numbered([
  'En Productos, pulse Agregar Producto.',
  'Escriba el nombre y elija si es un insumo. Para un insumo, elija Kilogramos o Litros; para un producto de venta, indique precio y unidad.',
  'Agregue una imagen si está disponible y revise los campos.',
  'Pulse Guardar. Si el alta funciona, aparece un aviso y el producto vuelve a la lista.',
], left, y, contentWidth, 8.8, 2)
callout('Exportación', 'Cuando exista el botón Exportar, genera un archivo Excel del catálogo disponible. Revise el archivo antes de compartirlo: puede contener información interna.', left, y + 1, contentWidth, colors.pale)

startPage('04 - Catálogos', 'Ejemplo visual: alta de producto', 'El formulario ilustra los campos reales del catálogo Productos; no es una captura de pantalla.')
y = 63
y = numbered([
  'Abra Productos y seleccione Agregar Producto.',
  'Complete Nombre del producto y Unidad de medida.',
  'Marque si es insumo. En ese caso elija Kilogramos o Litros; si no es insumo, elija Unidades e indique el precio de venta.',
  'Seleccione la imagen requerida (PNG, JPEG o WEBP) y compruebe la vista previa.',
  'Pulse Guardar cuando el botón esté habilitado y verifique el aviso y el registro en la lista.',
], left, y, 82, 8.3, 2)
productFormFigure(108, 63, 84, 126)
y = callout('Patrón similar, campos distintos', 'En Platillos, Combos y Sucursales también se consulta y mantiene información con formularios propios. Cambian los campos y validaciones; siga las etiquetas de cada pantalla y confirme siempre el registro correcto.', left, 194, contentWidth, colors.cream)
y = bullets([
  'Si Guardar está deshabilitado, revise los campos obligatorios y el formato de la imagen.',
  'Para un insumo, no capture precio de venta; para un producto no insumo, el precio es requerido.',
  'La baja puede afectar recetas, existencias o pedidos: verifique el nombre antes de confirmar.',
], left, y, contentWidth, 8.5, 2)

startPage('05 - Catálogos', 'Qué administra cada módulo', 'La disponibilidad de altas, cambios y bajas depende de la pantalla y del perfil.')
y = 63
table([
  ['Modulo', 'Datos y acciones principales'],
  ['Productos', 'Descripción, tipo insumo/venta, unidad, costos/precio e imagen. Busca, filtra, pagina y exporta. Gerencia de Operaciones consulta; personal autorizado modifica.'],
  ['Platillos', 'Nombre, precio, receta e imagen. Permite consultar la receta y mantener platillos.'],
  ['Combos', 'Nombre, precio, platillos/productos que lo integran e imagen. Permite consultar contenido y mantener combos.'],
  ['Sucursales', 'Nombre, dirección y marca de sucursal/almacén. Administración agrega, consulta, modifica, elimina y exporta.'],
  ['Clientes', 'Consulta, búsqueda, orden alfabético, paginación y exportación. La pantalla permite retirar/bloquear un cliente; no presenta alta/edición CRUD completas.'],
  ['Almacén', 'Stock actual/mínimo, costos y última actualización. Registra entradas/salidas, modifica mínimo y consulta/exporta historial.'],
], left, y + 2, [35, 143], 7.7)
y = 143
y = heading('Filtros y resultados', left, y)
y = bullets([
  'Los catálogos tienen búsqueda y paginación; las listas mantienen el total de registros y la página actual.',
  'Los filtros disponibles son propios de cada catálogo: por ejemplo precio/orden alfabético o tipo de insumo.',
  'En productos, platillos y combos puede abrir la imagen; platillos permite ver receta y combos su contenido.',
], left, y, contentWidth, 8.8, 2.3)
callout('Bajas con cuidado', 'Eliminar o retirar un registro puede afectar pedidos e inventario. Verifique el identificador/nombre y consulte al responsable antes de una baja irreversible.', left, y + 3, contentWidth, colors.pale)

startPage('06 - Iteraciones del proyecto', 'Funciones del segundo y tercer sprint', 'Clasificación conforme al alcance indicado para este manual: Sprint 2, Almacén; Sprint 3, Ventas y Pedidos.')
y = 63
y = callout('Sprint 2 - Almacén', 'Consulta de existencias por sucursal, registro de entradas y salidas, actualización del stock mínimo y consulta/exportación del historial de movimientos.', left, y, contentWidth, colors.cream)
y = heading('Operación de Almacén', left, y)
y = bullets([
  'El personal autorizado consulta producto, stock actual y mínimo, unidad y fecha de actualización.',
  'Entrada registra mercancía recibida; Salida registra cantidades descontadas. Valide unidad y cantidad antes de guardar.',
  'El encargado puede ajustar el mínimo y revisar movimientos anteriores; el acceso y sucursal dependen del rol.',
], left, y, contentWidth, 8.9, 2.2)
y += 2
y = heading('Sprint 3 - Ventas y Pedidos', left, y)
y = bullets([
  'El cliente consulta el menú, arma un carrito y solicita un pedido para recoger y pagar en sucursal.',
  'Caja permite al cajero o Administrador crear una orden de mostrador, aplicar descuento autorizado, registrar el pago y calcular cambio.',
  'Órdenes permite localizar pedidos pendientes y continuar con su cobro; Ventas consulta operaciones y conciliación.',
  'El corte de caja registra el efectivo contado y, si hay una diferencia mayor a $5, solicita el motivo.',
], left, y, contentWidth, 8.9, 2.4)
callout('Importante', 'La disponibilidad de cada botón depende del rol, la sucursal seleccionada y el estado de la operación. Confirme siempre el resultado antes de repetir una acción.', left, y + 3, contentWidth, colors.pale)

startPage('07 - Pedido en línea', 'Elegir productos y armar el carrito', 'Flujo para clientes desde el menú público; la captura muestra datos de ejemplo del menú de la aplicación.')
y = 63
y = numbered([
  'Abra el menú público y seleccione la sucursal donde recogerá el pedido.',
  'Busque un nombre o recorra Combos, Platillos y Productos.',
  'Pulse el botón + del artículo para agregarlo. El número del carrito refleja artículos agregados.',
  'Abra el carrito, revise nombre, cantidad e importe; quite artículos no deseados o vacíe el carrito.',
  'Pulse Continuar para revisar los datos del pedido.',
], left, y, contentWidth, 8.8, 2.2)
y += 3
imageFigure(captures.menu, 'Captura real: menú público, sucursal y artículos.', left, y, contentWidth, 125)
callout('Ejemplo de uso', 'La captura de apoyo incluye un combo de ejemplo con precio visible de $149 MXN. Los precios e inventario cambian según la configuración actual; siempre confirme el total en pantalla.', left, 254, contentWidth, colors.cream)

startPage('08 - Pedido en línea', 'Revisar y confirmar', 'El pedido en línea se recoge y se paga en efectivo en la sucursal seleccionada.')
y = 63
const half = 84
y = heading('Antes de confirmar', left, y)
y = bullets([
  'Inicie sesión con una cuenta cuyo rol sea Cliente. El pedido no se envía con una sesión de empleado o sin sesión.',
  'Complete nombre, correo electrónico y teléfono de contacto.',
  'Revise la sucursal, el resumen, cantidades e importe total.',
  'El método disponible en esta pantalla es pagar en efectivo en sucursal.',
  'Pulse Confirmar pedido una sola vez y espere el resultado.',
], left, y, half, 8.6, 2.1)
callout('Confirmación', 'Si el pedido se registra, aparece una pantalla de confirmación con la sucursal de recogida. Al volver al menú se limpia el carrito.', left, y + 1, half, colors.cream)
imageFigure(captures.cart, 'Captura real: carrito con resumen e importe.', 108, 65, 84, 88)
imageFigure(captures.checkout, 'Captura real: formulario de confirmación.', 108, 165, 84, 100)
text('No envíe el mismo pedido nuevamente si la pantalla tarda: verifique primero la confirmación o consulte a caja.', left, 260, half, 7.8, colors.redDark, 'bold')

startPage('09 - Sprint 3 · Ventas y Pedidos', 'Crear una orden desde Caja (POS)', 'Procedimiento para venta de mostrador; el esquema no sustituye la captura de una sesión real.')
y = 63
y = numbered([
  'Entre al módulo Caja y pulse Nueva orden.',
  'Busque o recorra el menú de productos, platillos y combos. Pulse + en cada artículo que solicite el cliente.',
  'Revise la orden y use los controles para ajustar cantidades. Retire artículos incorrectos antes de continuar.',
  'Pulse Continuar. En la pantalla Venta, el descuento es opcional: busque al cliente por correo para usar puntos o valide el código de empleado autorizado.',
  'Compruebe el importe total e ingrese el efectivo recibido. Confirmar se habilita cuando el pago cubre el total; revise el cambio calculado.',
  'Pulse Confirmar una vez y espere el aviso Orden creada correctamente. Si hay cambio, entréguelo al cliente.',
], left, y, 82, 8.1, 1.8)
posFigure(108, 63, 84, 126)
y = heading('Antes de confirmar', left, 196)
y = bullets([
  'Si no desea aplicar descuento, deje el campo vacío; no es obligatorio asociar un cliente para una venta normal.',
  'No repita el cobro por demora o error de red: confirme primero si se generó la orden.',
  'El acceso a Caja corresponde a Cajero y Administrador.',
], left, y, contentWidth, 8.4, 2)
callout('Pedido en línea', 'Las órdenes creadas por clientes se consultan en Órdenes. Revise el pedido, estado y sucursal antes de cobrarlo; Ventas muestra operaciones registradas y sus filtros.', left, y + 2, contentWidth, colors.cream)

startPage('09 - Sprint 3 · Ventas y Pedidos', 'Procedimiento de corte de caja', 'El corte compara efectivo contado con el importe esperado para una caja determinada.')
y = 63
y = numbered([
  'Entre a Ventas con el perfil Gerente de Sucursal y seleccione una caja específica. No use la opción Todas para ejecutar un corte.',
  'Cuando el sistema indique que el corte está disponible, pulse Corte de caja.',
  'Cuente el efectivo físico de esa caja e introduzca el Total contado. Pulse Comparar importe.',
  'Revise el importe contado, el esperado y la diferencia que muestra el sistema.',
  'Si el descuadre es de hasta $5, pulse Confirmar corte. Si supera $5, escriba el motivo y seleccione Revisar reporte.',
  'Compruebe el texto del reporte y pulse Confirmar envío. Si el correo no está configurado, use Guardar motivo; el sistema guarda la explicación, pero no enviará correo.',
], left, y, 82, 8.1, 1.8)
cashCutFigure(108, 63, 84, 126)
y = callout('Cierre y control', 'El corte registra la conciliación; anote cualquier diferencia y reporte el folio a Gerencia. No haga un segundo corte para corregir un resultado sin confirmar primero el estado del anterior.', left, 198, contentWidth, colors.cream)
y = bullets([
  'Si no aparece el botón o está deshabilitado, revise rol, caja seleccionada y si hay conciliación pendiente.',
  'Un corte requiere una caja numérica específica; “Todas” solo sirve para consultar ventas.',
  'Guarde el motivo cuando haya descuadre mayor al margen; el correo depende de la configuración de EmailJS.',
], left, y, contentWidth, 8.4, 2)

startPage('Operación', 'Almacén y cocina', 'Los cambios de stock y de estado de una comanda quedan registrados por los servicios del sistema.')
y = 63
y = heading('Almacén', left, y)
y = numbered([
  'Entre a Almacén. Administrador o Gerencia puede seleccionar sucursal; el encargado ve el almacén asignado.',
  'Busque el producto y revise stock actual, mínimo, unidad y fecha de actualización.',
  'Para recibir mercancía, pulse Entrada; capture los datos solicitados y confirme.',
  'Para descontar existencias, pulse Salida; valide producto y cantidad antes de guardar.',
  'Use la acción de editar para actualizar el stock mínimo. Abra el historial para revisar entradas y salidas anteriores.',
  'Exporte el inventario o historial a Excel si necesita un reporte.',
], left, y, contentWidth, 8.8, 2)
y += 2
y = heading('Cocina', left, y)
y = numbered([
  'Abra Cocina. El Administrador puede cambiar de sucursal; Jefe de Cocina trabaja sobre la sucursal asignada.',
  'Revise cada comanda, hora de registro, estado y detalle de platillos (incluye los platillos dentro de combos).',
  'Al terminar la preparación, pulse Marcar como terminada. Si se marcó por error, use Marcar como pendiente.',
  'La lista se actualiza al recibir cambios en tiempo real; si no llegan, actualice la página y avise al administrador.',
], left, y, contentWidth, 8.8, 2)
callout('Unidades', 'El inventario puede expresarse en unidades, kilogramos o litros. Confirme la unidad de medida antes de registrar cantidades.', left, y + 3, contentWidth, colors.cream)

startPage('11 - Ayuda y buenas prácticas', 'Errores, recomendaciones y soporte', 'Pasos sencillos para reducir errores y preparar un reporte útil.')
y = 63
y = table([
  ['Mensaje o situación', 'Qué revisar'],
  ['Credenciales incorrectas o no fue posible iniciar sesión.', 'Compruebe usuario/correo y contraseña; revise bloqueo de mayúsculas y vuelva a intentarlo. Si persiste, solicite reactivación al administrador.'],
  ['No se pudo conectar con el servidor.', 'Revise internet y vuelva a cargar. Si continúa, reporte la hora, sucursal, módulo y navegador; no repita un cobro/pedido sin comprobar su estado.'],
  ['El servidor rechazó el pedido (400).', 'Revise datos obligatorios, sucursal, carrito y sesión Cliente; copie el mensaje exacto y solicite apoyo si no identifica el campo.'],
  ['Tu sesión expiró.', 'Inicie sesión otra vez y confirme si la acción anterior se completó antes de reenviarla.'],
  ['No hay comandas para mostrar.', 'No es necesariamente un error: revise sucursal y espere a que se registre una orden.'],
  ['Descuadre o reporte por correo no enviado.', 'Guarde el motivo, revise el total contado y avise a Gerencia. El envío depende de la configuración de correo.'],
], left, y + 2, [69, 109], 7.5)
y = 161
y = heading('Buenas prácticas', left, y)
y = bullets([
  'Verifique sucursal, artículo, unidad, precio, folio y total antes de confirmar.',
  'Evite duplicar clics en pedidos, cobros, entradas, salidas o corte.',
  'Cierre sesión al terminar el turno y no comparta credenciales.',
  'No elimine catálogos ni registros sin autorización; conserve folios y comprobantes.',
  'Confirme primero el estado de la operación si aparece un error de conexión.',
], left, y, contentWidth, 8.3, 1.8)
y += 1
y = heading('Soporte técnico', left, y)
y = text("La aplicación consultada no publica un teléfono o correo de soporte técnico. Solicite al administrador responsable de Mandy's POS el canal oficial de atención; no use el correo de reporte de descuadres como mesa de ayuda.", left, y, contentWidth, 8.3) + 2
y = bullets([
  'Reporte: sucursal/rol, módulo y página, fecha/hora, pasos realizados, mensaje literal, folio e impacto.',
  'Adjunte captura sin datos personales sensibles. Nunca envíe contraseñas ni datos de pago.',
  'Indique navegador y si el problema se repite después de recargar o iniciar sesión de nuevo.',
], left, y, contentWidth, 8.1, 1.6)
const reviewedDate = new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date())
callout('Versión del manual', `Preparado a partir del frontend revisado el ${reviewedDate}. Los nombres, permisos y funciones pueden variar con nuevas versiones.`, left, 262, contentWidth, colors.cream)

pdf.setProperties({
  title: "Manual de Usuario - Mandy's POS",
  subject: "Guía de usuario del sistema Mandy's POS",
  author: "Mandy's POS",
  creator: "Mandy's POS documentation",
})

pdf.save(output)
console.log(`PDF generado: ${output}`)
