# Trust panel

- Licence and insurance records are written only by the `trust` edge function (plan, document owner and admin role checked there; decisions through the `trust_decide` database function), and a card reads only the `get_card_trust` database function through `src/lib/trust.ts`, so a browser can never mark itself checked and a tile can never show something that is not true today.
