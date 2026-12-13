# SlotLens · Long Tail demo

SlotLens is a Solana execution analytics dashboard built for the CoinGecko API × Superteam Long Tail hackathon. It compares realized swap prices with CoinGecko reference prices and shows network fees and coverage alongside the measurements.

[Live dashboard](https://app.slotlens.io) · [Public API docs](https://docs.slotlens.io)

## Quickstart

Use Node.js 22.12 or later. From a checkout of this repository, run:

```sh
npm install
npm run dev
```

Open the local URL Vite prints, usually [http://127.0.0.1:5173](http://127.0.0.1:5173). Vite forwards requests under `/api/v1` to the public SlotLens API at `https://app.slotlens.io`. To use another API origin, copy `env.example` to `.env.local` and set `VITE_API_BASE_URL` to the origin, without the `/api/v1` suffix.

Run `npm run build` to produce the static frontend in `dist/`. Run `npm run preview` to preview that build with the same API proxy. When serving the static build separately, route `/api/v1` on the frontend origin to the public SlotLens API.

## Pages

| Page | What you can explore |
| --- | --- |
| Trades | Filter swap legs by token, wallet, DEX or side. Open a row to inspect its price references, network fees and transaction links. |
| Wallets | Explore hourly execution costs and transaction attempts for the demo wallets. |
| Tokens | Compare token-level execution costs, reference coverage and confidence grades. |
| Venues | Compare historical execution costs across venues for the same token, side and size. |
| Methodology | Read how SlotLens measures price deviations, network fees, confidence and coverage. |

## Architecture

```text
CoinGecko API + Solana on-chain data → private pipeline and analytics store
                                   → public SlotLens API → this frontend
```

CoinGecko API provides on-chain swap observations, pool price candles and token metadata. Solana transaction data supplies details such as slots, fees and transaction outcomes. SlotLens combines these inputs and computes the execution analytics exposed by the public read-only API. The [SlotLens CoinGecko client](https://github.com/slotlens/slotlens-coingecko-client) is available separately.

The frontend runs locally using the steps in this README. The data pipeline and analytics store are private.

## License

This frontend is licensed under the [GNU Affero General Public License v3.0](LICENSE).
