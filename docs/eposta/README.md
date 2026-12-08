# Auth e-posta şablonları

Supabase › Authentication › Emails › Templates'e yapıştırılır. Uygulama link değil kod bekler, bu yüzden ikisi de `{{ .Token }}` gösterir, `{{ .ConfirmationURL }}` kullanmaz.

| Şablon | Konu (Subject) | Gövde |
|---|---|---|
| Confirm sign up | `Bookish doğrulama kodun: {{ .Token }}` | `kayit-dogrulama.html` |
| Reset password | `Bookish şifre sıfırlama kodun: {{ .Token }}` | `sifre-sifirlama.html` |

Gönderen: `no-reply@bookishapp.online` (Resend, SMTP). Kodun uzunluğu ve süresi: Authentication › Sign In / Providers › Email.
