---
name: Malla AI - Slate (Light)
colors:
  background: '#F8FAFC'
  on-background: '#0F172A'
  surface: '#FFFFFF'
  surface-container-low: '#F8FAFC'
  surface-container: '#F1F5F9'
  surface-container-high: '#E2E8F0'
  surface-container-highest: '#CBD5E1'
  on-surface: '#0F172A'
  on-surface-variant: '#475569'
  on-surface-muted: '#64748B'
  outline: '#CBD5E1'
  outline-variant: '#E2E8F0'
  primary: '#047857'
  primary-hover: '#065F46'
  on-primary: '#FFFFFF'
  primary-container: '#ECFDF5'
  on-primary-container: '#065F46'
  primary-decorative: '#10B981'
  secondary: '#0E7490'
  on-secondary: '#FFFFFF'
  secondary-container: '#ECFEFF'
  on-secondary-container: '#155E75'
  secondary-decorative: '#06B6D4'
  status-pending: '#64748B'
  status-running: '#0E7490'
  status-success: '#047857'
  status-warning: '#B45309'
  status-error: '#DC2626'
  error: '#DC2626'
  on-error: '#FFFFFF'
  error-container: '#FEF2F2'
  on-error-container: '#991B1B'
typography:
  headline-lg:
    fontFamily: Space Grotesk
    fontSize: 2.25rem
    fontWeight: '700'
    lineHeight: 2.5rem
  headline-md:
    fontFamily: Space Grotesk
    fontSize: 1.75rem
    fontWeight: '600'
    lineHeight: 2rem
  headline-sm:
    fontFamily: Space Grotesk
    fontSize: 1.25rem
    fontWeight: '600'
    lineHeight: 1.75rem
  body-lg:
    fontFamily: Inter
    fontSize: 1rem
    fontWeight: '400'
    lineHeight: 1.5rem
  body-md:
    fontFamily: Inter
    fontSize: 0.875rem
    fontWeight: '400'
    lineHeight: 1.25rem
  body-sm:
    fontFamily: Inter
    fontSize: 0.75rem
    fontWeight: '500'
    lineHeight: 1rem
  label-md:
    fontFamily: Inter
    fontSize: 0.875rem
    fontWeight: '600'
    lineHeight: 1.25rem
  label-sm:
    fontFamily: Inter
    fontSize: 0.75rem
    fontWeight: '600'
    lineHeight: 1rem
  code:
    fontFamily: JetBrains Mono
    fontSize: 0.8125rem
    fontWeight: '500'
    lineHeight: 1.25rem
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  gutter: 1rem
  gutter-lg: 1.5rem
  margin: 1rem
  margin-md: 1.5rem
  margin-lg: 2rem
  space-xs: 0.25rem
  space-sm: 0.5rem
  space-md: 1rem
  space-lg: 1.5rem
  space-xl: 2rem
---

# Malla AI — Sistema de diseño (modo claro)

## Alcance

**Malla AI** es la aplicación interna con la que la agencia Eje Operativo opera su pipeline: dashboard de agentes, CRM, clientes, pagos y panel del consultor del diagnóstico. Solo la ve el equipo de la agencia.

Este modo claro es **opcional**: la app es oscura por defecto (`DESIGN-malla-ai-dark.md`) y este archivo existe por si se ofrece un selector de tema. **No se usa en nada que vea el cliente final**: la encuesta pública, las propuestas y los PDF usan la marca Eje Operativo (`DESIGN-eje-operativo-*.md`).

La cabecera YAML es la fuente de verdad: todos los hex de este documento coinciden con ella.

## 1. Color

- **Superficies:** fondo `#F8FAFC`, tarjetas `#FFFFFF`, contenedores `#F1F5F9`, bordes `#E2E8F0` y `#CBD5E1`. Jerarquía con bordes finos, sin sombras pesadas.
- **Texto:** principal `#0F172A`, secundario `#475569`, metadatos `#64748B` (solo sobre `#FFFFFF` o `#F8FAFC`).
- **Primario, esmeralda (`#047857`, hover `#065F46`):** botones de acción principal, éxito y validaciones. Es un tono más oscuro que el del logo porque `#10B981` no alcanza contraste sobre blanco.
- **Secundario, cian (`#0E7490`):** enlaces, estados "en proceso", webhooks.
- **Decorativos (`#10B981`, `#06B6D4`):** los colores del logo. Solo para iconos, puntos de estado, líneas y gráficos, **nunca para texto** ni como fondo de un botón con texto blanco.
- **Estados de agentes:** pendiente `#64748B`, en proceso `#0E7490`, listo `#047857`, aviso `#B45309`, error `#DC2626`.

### Contraste verificado (WCAG 2.1, ≥ 4,5:1 para texto normal)
| Par | Ratio |
|---|---|
| `#0F172A` sobre `#F8FAFC` | 17,1 |
| `#FFFFFF` sobre `#047857` (botón) | 5,5 |
| `#0E7490` sobre `#FFFFFF` (enlace) | 5,4 |
| `#065F46` sobre `#ECFDF5` (insignia) | 7,3 |
| `#155E75` sobre `#ECFEFF` (insignia) | 7,0 |
| `#B45309` sobre `#FFFFFF` (aviso) | 5,0 |
| `#64748B` sobre `#FFFFFF` | 4,8 |
| Descartados: `#10B981` sobre blanco (2,5), `#059669` (3,8), `#0891B2` (3,7) | — |

## 2. Tipografía

- **Titulares y marca:** `Space Grotesk` (600, 700).
- **Cuerpo e interfaz:** `Inter` (400, 500, 600): formularios, CRM, listados de clientes.
- **Consola y datos:** `JetBrains Mono` (400, 500): JSON de los agentes, códigos ISO de moneda (`CLP`, `PEN`, `USD`), logs de n8n.
- Cifras con `font-variant-numeric: tabular-nums`.

## 3. Formas y espaciado

- Radios: `8px` en controles y filas, `16px` en tarjetas de agente y paneles, círculos para puntos de estado.
- Ritmo de 8 px (`space-xs` a `space-xl`).

## 4. Componentes

- **Botón primario:** fondo `#047857`, texto `#FFFFFF`, hover `#065F46`.
- **Botón secundario:** fondo `#FFFFFF`, borde `1px solid #CBD5E1`, texto `#0F172A`; hover con borde `#0E7490`.
- **Insignias de estado:** fondo del contenedor del estado (`#ECFDF5`, `#ECFEFF`, `#FEF2F2`…), texto oscuro del mismo tono, borde de 1 px.
- **Tarjetas:** `#FFFFFF`, borde `1px solid #E2E8F0`, radio `16px`.

## 5. Logotipos e isotipos

- `logo-malla-ai.svg`: texto `#0F172A` e isotipo de 4 nodos en rombo.
- `isotipo-malla-ai.svg` (cuadrado) e `isotipo-malla-ai-circular.svg` para favicon y avatares sobre fondo claro; PNG de 1024 px para redes.
