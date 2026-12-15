# SlotLens · Long Tail demo

SlotLens helps Solana long-tail traders and analysts explore execution costs, benchmark venues and understand wallet behavior using CoinGecko API and on-chain data.

On **December 12, 2026 (UTC)**, SlotLens tracked **344,083 swaps** across **130 pools** and **20 long-tail tokens**. Of those, **328,774 swaps** across **57 pools** qualified for comparison against CoinGecko minute prices.

The tokens are long-tail crypto and tokenized stocks outside CoinGecko's top 100, picked by their pool's 24-hour volume within set liquidity and volume bands, up to 10 per class. The Methodology page lists the exact filters.

The live dashboard reads the production API, which we plan to refresh with a new daily snapshot. Its numbers may differ slightly from the figures above by the time you look.

Built for the CoinGecko API × Superteam Long Tail hackathon.

[Live dashboard](https://app.slotlens.io) · [Public API docs](https://docs.slotlens.io)

## Setup

Use Node.js 22.12 or later.

```sh
cp env.example .env
npm install
npm run dev
```

Open the local URL Vite prints, usually [http://127.0.0.1:5173](http://127.0.0.1:5173). The `env.example` file contains only `VITE_API_BASE_URL`, which points to the public SlotLens API. Vite forwards `/api/v1` requests to that API.

Run `npm run build` to produce the static frontend in `dist/`. Run `npm run preview` to preview that build with the same API proxy. When serving the static build separately, route `/api/v1` on the frontend origin to the public SlotLens API.

## Pages

| Page | What you can explore |
| --- | --- |
| Trades | Filter swap legs by token, wallet, DEX or side. Open a row to inspect its price references, network fees and transaction links. |
| Wallets | Explore hourly execution costs and transaction attempts for the demo wallets. |
| Tokens | Compare token-level execution costs, reference coverage and confidence grades. |
| Venues | Compare historical execution costs across venues for the same token, side and size. |
| Methodology | Read how SlotLens measures price deviations, network fees, confidence and coverage. |

## Dec 12 snapshot screenshots

**Tokens** · Swap costs and reference coverage by token.

![Tokens dashboard showing the Dec 12 snapshot totals, median execution cost and token coverage](docs/screenshots/tokens.jpg)

**Venues** · Pool rankings for ANT sells under $100.

![Venues dashboard comparing three pools for ANT sells under $100](docs/screenshots/venues.jpg)

**Wallets** · Hourly swap costs and recorded failures for the multi-venue trader.

![Wallets dashboard showing hourly swap costs, a 5.1% recorded failure rate and fees on failed attempts](docs/screenshots/wallets.jpg)

## How CoinGecko API is used

- On-chain DEX trades supply the swap legs on Trades and the observations behind Tokens, Venues and Wallets.
- Pool discovery and token pool data identify the pools used for the long-tail universe and venue comparisons.
- Pool OHLCV candles supply minute reference prices for comparing swap execution across Trades, Tokens, Venues and Wallets.
- Token data and CoinGecko's coin catalog supply token details and help identify long-tail tokens. Some tokens have on-chain pool data without a coin listing.

## How Solana is used

SlotLens reads transactions through Solana RPC. RPC adds what CoinGecko trades don't carry: network fees (base and priority), slots and transaction outcomes. For the demo wallets, it also finds failed attempts, which still pay fees but never appear as trades. This lets you see fees and failures next to measured execution costs.

## Architecture

```text
CoinGecko API + Solana on-chain data → private pipeline and analytics store
                                   → public SlotLens API → this frontend
```

CoinGecko API provides on-chain swap observations, pool price candles and token metadata. Solana transaction data supplies details such as slots, fees and transaction outcomes. SlotLens combines these inputs and computes the execution analytics exposed by the public read-only API. The [SlotLens CoinGecko client](https://github.com/slotlens/slotlens-coingecko-client) is available separately.

The frontend runs locally using the steps in this README. The data pipeline and analytics store are private.

## License

This frontend is licensed under the [GNU Affero General Public License v3.0](LICENSE).
