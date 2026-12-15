# SlotLens · Long Tail demo

SlotLens helps Solana long-tail traders and analysts explore execution costs, benchmark venues and understand wallet behavior using CoinGecko API and on-chain data.

The live dashboard shows the latest published full UTC day. Check the snapshot label in the app for the date. The wallets show their own collection windows.

The tokens are long-tail crypto and tokenized stocks outside CoinGecko's top 100, picked by their pool's 24-hour volume within set liquidity and volume bands, up to 10 per class. The Methodology page lists the exact filters.

Built for the CoinGecko API × Superteam Long Tail hackathon.

[Live dashboard](https://app.slotlens.io) · [Public API docs](https://docs.slotlens.io) · [Methodology](https://app.slotlens.io/#/methodology)

## Setup

Use Node.js 22.12 or later with npm. npm installs its dependencies in the checkout, so no virtualenv or global npm packages are needed.

```sh
git clone https://github.com/slotlens/slotlens-coingecko-longtail.git
cd slotlens-coingecko-longtail
cp env.example .env
npm ci
npm run dev
```

Open the local URL Vite prints. The default is `http://127.0.0.1:5173`, and Vite picks another port if that one is in use. Trades opens first. The example configuration points to the public SlotLens API, and Vite forwards `/api/v1` requests there. You need an internet connection to load the snapshot. No API key or local database is required.

To check the production build, stop the dev server with Ctrl+C, run `npm run build` to create `dist/`, then run `npm run preview` and open its printed URL. Preview uses the same API proxy. When serving the static build separately, route `/api/v1` on the frontend origin to the public SlotLens API.

## Pages

| Page | What you can explore |
| --- | --- |
| Trades | Filter swap legs by token, wallet, DEX or side. Open a row to inspect its price references, network fees and transaction links. |
| Wallets | Explore hourly execution costs and transaction attempts for the demo wallets. |
| Tokens | Compare token-level execution costs, reference coverage and confidence grades. |
| Venues | Compare historical execution costs across venues for the same token, side and size. |
| Methodology | Read how SlotLens measures price deviations, network fees, confidence and coverage. |

## Dec 12 snapshot screenshots

The hackathon snapshot covers **December 12, 2026 (UTC)**. SlotLens tracked **344,083 swaps** across **130 pools** and **20 long-tail tokens**. Of those, **328,774 swaps** across **57 pools** qualified for comparison against CoinGecko minute prices.

**Tokens** · Swap costs and reference coverage by token. SlotLens computed the measured gaps below from CoinGecko minute prices. The venue count varies by minute. A swap contributes to a gap only when another venue has a usable reference.

![Tokens dashboard showing the Dec 12 snapshot totals, median execution cost and token coverage](docs/screenshots/tokens.jpg)

| Token shown | Median measured gap vs best of N other venues | Traded pool-minutes without a candle | Single-fill pool-minutes | CoinGecko listing | Issuer status |
| --- | --- | --- | --- | --- | --- |
| ANT | +16.1 bps vs best of 0–3 other venues observed, over 118,570 swaps with a comparison | 1,334 of 5,405 (24.7%) | 977 | Unlisted | Verified |
| OPENAI | +90.7 bps vs best of 0–3 other venues observed, over 32,670 swaps with a comparison | 359 of 2,522 (14.2%) | 637 | Listed | Verified |

<details>
<summary>Pools priced per side for the tokens shown</summary>

CoinGecko prices each side of these pools separately. SlotLens flags these pools and excludes their swaps from the confidence grade’s measured sample.

- ANT on Meteora: [FJs4…7LXt](https://www.geckoterminal.com/solana/pools/FJs4LN9SpSUW5gdePMbBitncsLfh7ZvE7r4XaVUQ7LXt), [7VwJ…x9d](https://www.geckoterminal.com/solana/pools/7VwJchiKpGR1W3AiDiwDWwV5V2eLjaxeCBGH6cA5Ax9d) and [8GTC…UmpdX](https://www.geckoterminal.com/solana/pools/8GTCUyGQsVNq7cdWEszyNb6w9uiUo727BdGu6v7UmpdX).
- ANT on Raydium CLMM: [4v6g…tJV1](https://www.geckoterminal.com/solana/pools/4v6geaGFiFfQP9HbrxSLdwFKsda8V7jr99ADYq9NtJV1), [2HmU…Tdkv](https://www.geckoterminal.com/solana/pools/2HmUEB8WXgoC797RPh97the6tnJcpp7kHxpQjZRFTdkv) and [AzFm…f8](https://www.geckoterminal.com/solana/pools/AzFmLSSVabxCpcZBL94KDr6EUcCNhS2KYHtwFbWHi3f8).
- MPAW / ANT on Meteora DAMM v2: [EHtR…Q6mj](https://www.geckoterminal.com/solana/pools/EHtR531JgXs5KXHH446mWJob8CtTZgw5QhCDXTtiQ6mj).
- ANT on Orca: [J7mE…rsk](https://www.geckoterminal.com/solana/pools/J7mEHdBtAKGUsfiGnk3bL9cRVxqqcqx4HTxXb4wNnrsk).
- OPENAI on PumpSwap: [GeQ8…6aTGE](https://www.geckoterminal.com/solana/pools/GeQ8dQqMZ2q6qwN4GeL3jLVpeUt99BDCAKnX3aF6aTGE).

</details>

**Venues** · For ANT sells under $100 on Dec 12 UTC, SlotLens ranked three pools by the median measured cost of past swaps against the shared CoinGecko minute mid. The ranked pools had 23,195, 6,418 and 15,245 measured swaps, respectively. The Meteora pool FJs4…7LXt and Raydium CLMM pool 4v6g…tJV1 are flagged as priced per side.

![Venues dashboard comparing three pools for ANT sells under $100](docs/screenshots/venues.jpg)

**Wallets** · Hourly swap costs and recorded failures for the multi-venue trader, computed by SlotLens from CoinGecko minute prices and Solana transactions.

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
