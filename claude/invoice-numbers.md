# Invoice numbers and duplicates

## How the check works

When the supplier marks delivery, the contract stores a **fingerprint** of the invoice number: a fixed-length code calculated from the text. It remembers which fingerprints each supplier wallet has used, and refuses a second use.

The smallest change in the text gives a completely different fingerprint. So `INV-1`, `inv-1` and `INV 1` would count as three numbers unless they are first converted to one **standard form**. That conversion is called normalisation.

## Standard form

The tool applies these steps before calculating a fingerprint:

1. Convert look-alike characters, such as full-width letters, to ordinary ones.
2. Remove all spaces.
3. Turn long dashes into ordinary hyphens.
4. Convert to capitals.

| Typed | Standard form |
|---|---|
| `acme-2027-7k9m-x2qt-4hwd-r8vb` | `ACME-2027-7K9M-X2QT-4HWD-R8VB` |
| `ACME - 2027 - 7K9M - X2QT - 4HWD - R8VB` | `ACME-2027-7K9M-X2QT-4HWD-R8VB` |
| `INV-1` | Refused: too short and guessable |

Leading zeros and missing hyphens are not corrected. The strict format refuses such numbers instead.

## Required format

`PREFIX-YEAR-XXXX-XXXX-XXXX-XXXX`

- **Prefix:** 2 to 10 letters or digits, for people to read.
- **Year:** 4 digits.
- **Random part:** 16 characters from a set of 32, which is 80 random bits. I, L, O and U are left out because they are easily misread.

The random part matters because fingerprints are public. Anyone can calculate the fingerprints of `INV-1` to `INV-99999` and compare. With 80 random bits that is impractical.

### The pattern in the code

`local/libs/invoice.ts` checks the format with a regular expression, a compact pattern that text is compared with:

```text
^[A-Z0-9]{2,10}-\d{4}(-[0-9A-HJKMNP-TV-Z]{4}){4}$
```

| Part | Meaning | Example |
|---|---|---|
| `^` and `$` | The whole text must match, with nothing before or after | |
| `[A-Z0-9]{2,10}` | Prefix of 2 to 10 capitals or digits | `ACME` |
| `-\d{4}` | Hyphen and a 4-digit year | `-2027` |
| `(-[0-9A-HJKMNP-TV-Z]{4}){4}` | Four groups of a hyphen and 4 characters, without I, L, O and U | `-7K9M-X2QT-4HWD-R8VB` |

The pattern can't tell:

- whether the last 16 characters are random. `ACME-2027-0000-0000-0000-0001` would pass, so let the tool create the numbers
- whether the year makes sense
- whether a permitted character is wrong, such as 8 instead of 9. The buyer's comparison with the blockchain record catches that

## When a number is used or free

| Event | Number |
|---|---|
| Order created or funded | Still free |
| Delivery marked | Used |
| Supplier paid in full or in part | Used for good |
| Arbiter awards the supplier nothing | Free again, for a new order |

## What the check can't catch

| Gap | Explanation |
|---|---|
| Another supplier wallet | The same supplier with a second wallet looks like a different supplier |
| Another escrow contract | Each deployed contract remembers only its own invoices |
| A changed number | The same goods billed under a new number look like a new invoice |
| Payment outside the escrow | A bank transfer for the same invoice is invisible to the contract |
| A supplier who bypasses the tool | The contract sees only the fingerprint, so **it can't check the format or the standard form** |

The contract could enforce the format only if full invoice numbers were public. That was rejected because real numbers and amounts help scammers send convincing fake invoices.

## What the buyer should check before the review ends

1. Run the tool on the invoice received:

   ```bash
   npm run invoice -- check "ACME-2027-7K9M-X2QT-4HWD-R8VB" invoice.pdf
   ```

2. Compare both codes with those in the delivery email. They must match exactly.
3. Check that the supplier's wallet is the one you know, and that these goods weren't billed before under another number or paid another way.
4. If anything differs, or the tool refuses the number, **open a dispute**.
