# GearBridge desk data format (version 1)

GearBridge ships with no desk data. You load your own as one JSON document: paste it on the page, import a
`.json` file, or start from **Empty template**. GearBridge checks every field. If anything is wrong, nothing is
loaded and each problem is listed with its path, for example `desks[0].closes: expected "HH:MM" (24-hour)`.

The data stays in your browser (`localStorage` for this site). **Clear my data** removes it. It is sent to an LLM
provider only if you set one up in the chat settings and then chat.

## Top level

| Field | Required | Rules |
| --- | --- | --- |
| `version` | yes | must be `1` |
| `source` | yes | 1–200 characters. Where the data came from and when, in your words. Every plan cites it. |
| `dayLabel` | no | up to 60 characters. The day the hours and counts apply to. |
| `staleAfterMinutes` | no | whole number 1–1440, default 120. Counts older than this, at your start time, are not planned on. |
| `locations` | yes | 1–20 places: every place you might start from, and every desk's building. |
| `desks` | yes | 1–6 desks. |
| `items` | yes | 1–50 kinds of equipment. |
| `stock` | yes (may be empty) | up to 300 rows, at most one per desk and item. |
| `walkingMinutes` | yes | walking times between places (see below). |
| `travelSource` | no | up to 200 characters. Where the walking times came from. Defaults to `source`. |

Any other field is rejected, so typos show up. Ids use lower-case letters, digits, `_` or `-`, start with a letter or
digit, and are at most 40 characters long. Times are 24-hour `"HH:MM"`.

## `locations[]`

`{ "id": ..., "name": ... }`. The name is 1–80 characters.

## `desks[]`

| Field | Required | Rules |
| --- | --- | --- |
| `id` | yes | unique id |
| `name` | yes | 1–80 characters |
| `where` | no | up to 120 characters, shown to the visitor |
| `locationId` | yes | an id from `locations` |
| `opens`, `closes` | yes | `"HH:MM"`; `closes` must be later than `opens` on the same day |
| `checkoutMinutes` | yes | whole number 0–240: time at the desk to check items out |
| `stockSource`, `hoursSource` | no | up to 160 characters each; default to `source` |

## `items[]`

`{ "id": ..., "name": ... }`. The name is 1–80 characters.

## `stock[]`

| Field | Required | Rules |
| --- | --- | --- |
| `deskId` | yes | an id from `desks` |
| `itemId` | yes | an id from `items` |
| `count` | yes | whole number 0–999 |
| `status` | no | `"in_service"` (default) or `"out_of_service"` |
| `verifiedAt` | yes | `"HH:MM"`: when the count was last confirmed that day |

A desk with no row for an item is treated as not having it.

## `walkingMinutes[]`

`{ "from": locationId, "to": locationId, "minutes": 0–600 }`. Either direction counts for both. You need a time
between **every location and every desk's location**, including between desks. GearBridge lists any missing pair.

## What GearBridge does with it

- It plans only on counts that are in service, high enough, and fresh at your start time.
- A stop is planned only if checkout finishes before that desk closes. If you arrive before a desk opens, the wait
  is included.
- Every stop shows its time calculation and the sources you gave.
