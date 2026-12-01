# UI kit

Every screen is built from these pieces, so the app looks like one thing.
Screens never set a font size, font family or colour of their own: text goes
through `Text` with a `variant`, colours through `colors.<role>` from
`@/theme`, gaps through `spacing`, corners through `radii`.

Illustrations are the exception: the bookcase, spines, cats, stamps, the
quote card's canvas, Wrapped and post-it notes draw with their own colours
and lettering on purpose.

## Which piece for what

| Need | Use |
| --- | --- |
| The title at the top of a page people browse | `PageHeader` (eyebrow, title or title tabs, subtitle, plain icon actions) |
| The bar on a full-screen task (compose, chat, quote card) | `TopBar` (back/close, centred title, one action) |
| Switching what a page shows | `Tabs` |
| Picking a value in a form | `Chip` |
| A titled block of a page | `Section` (or `SectionHeader` alone) |
| Nothing to show, or a missing item | `EmptyState` |
| A line in a list (settings, books, people) | `ListRow`, grouped in `ListGroup` |
| A number and what it counts | `StatTile` |
| A white block | `Card` |
| Icon-only button | `IconButton plain` in headers and bars |
| Asking before something that cannot be undone | `await confirm(title, message, action)`, never `Alert` |

## Type scale

`display` page titles · `title` big numbers · `heading` empty-state and card
titles · `subheading` section titles and bar titles · `body`/`bodyStrong`
running text and row titles · `small` secondary lines · `label` tabs, links,
tile labels · `caption` timestamps and fine print · `eyebrow` small capitals
above a page title or inside a card · `bookTitle`/`bookTitleSmall` a book's
own name · `quote` quoted lines · `hand` handwriting.

Inputs that are not `TextField` spread `typography.body` into their style.
