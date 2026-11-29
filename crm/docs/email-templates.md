# Correos de autenticación de Chatwise

Las plantillas HTML de los correos de autenticación (confirmar cuenta,
restablecer contraseña, invitación, enlace de acceso y cambio de correo) viven
en `public/email-templates/`. Next.js las publica como archivos estáticos:

| Correo | Archivo | URL publicada |
| --- | --- | --- |
| Confirmación de cuenta | `confirmation.html` | https://chatwise.tech/email-templates/confirmation.html |
| Restablecer contraseña | `recovery.html` | https://chatwise.tech/email-templates/recovery.html |
| Invitación al equipo | `invite.html` | https://chatwise.tech/email-templates/invite.html |
| Enlace de acceso (magic link) | `magic_link.html` | https://chatwise.tech/email-templates/magic_link.html |
| Cambio de correo | `email_change.html` | https://chatwise.tech/email-templates/email_change.html |

El logo está dibujado solo con HTML y CSS inline (cuadro morado #6D4AFF,
burbuja blanca con la estrella ✦ y colita), sin imágenes: Gmail bloqueaba o
guardaba en caché como rota la imagen del logo. En Outlook de escritorio se ven
el cuadro y la burbuja sin bordes redondeados ni colita.

## Variables del servicio `auth` (GoTrue)

En Supabase self-hosted, agrega estas variables al servicio `auth` (en el
`docker-compose.yml` o en el `.env` que este lea):

```env
# Plantillas (GoTrue descarga el HTML desde estas URL)
GOTRUE_MAILER_TEMPLATES_CONFIRMATION=https://chatwise.tech/email-templates/confirmation.html
GOTRUE_MAILER_TEMPLATES_RECOVERY=https://chatwise.tech/email-templates/recovery.html
GOTRUE_MAILER_TEMPLATES_INVITE=https://chatwise.tech/email-templates/invite.html
GOTRUE_MAILER_TEMPLATES_MAGIC_LINK=https://chatwise.tech/email-templates/magic_link.html
GOTRUE_MAILER_TEMPLATES_EMAIL_CHANGE=https://chatwise.tech/email-templates/email_change.html

# Asuntos
GOTRUE_MAILER_SUBJECTS_CONFIRMATION="Confirma tu cuenta de Chatwise"
GOTRUE_MAILER_SUBJECTS_RECOVERY="Restablece tu contraseña de Chatwise"
GOTRUE_MAILER_SUBJECTS_INVITE="Te invitaron a Chatwise"
GOTRUE_MAILER_SUBJECTS_MAGIC_LINK="Tu enlace de acceso a Chatwise"
GOTRUE_MAILER_SUBJECTS_EMAIL_CHANGE="Confirma tu nuevo correo en Chatwise"
```

Si las pones directamente en `docker-compose.yml`, van dentro de
`services.auth.environment` con el formato `CLAVE: valor` (las comillas son
necesarias en los asuntos por los acentos y espacios).

Después de cambiarlas, recrea el servicio para que las lea, por ejemplo
`docker compose up -d auth`. GoTrue guarda las plantillas en caché un rato.
Si cambias el HTML, despliega la app y reinicia `auth` para ver el cambio al
momento.

## Variables de plantilla

Las plantillas usan la sintaxis de Go templates de GoTrue. No las cambies:

| Variable | Dónde se usa |
| --- | --- |
| `{{ .ConfirmationURL }}` | Botón principal y enlace en texto de todos los correos |
| `{{ .Email }}` | Correo del usuario en el texto |
| `{{ .NewEmail }}` | Solo en `email_change.html`: el correo nuevo |

## Notas

- El aviso "Este enlace vence en 24 horas" coincide con el valor por defecto
  de `GOTRUE_MAILER_OTP_EXP` (86400 s). Si lo cambias, ajusta el texto.
- Las plantillas usan solo tablas y CSS inline (sin `<style>` ni JavaScript),
  con un botón VML para Outlook de escritorio. Funcionan en Gmail, Outlook y
  Apple Mail.
- Para probarlas: regístrate con un correo nuevo, pide restablecer la
  contraseña desde `/forgot-password` o invita a alguien desde
  `Configuración → Miembros del equipo`.
