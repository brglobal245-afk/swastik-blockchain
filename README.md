# Swastik Blockchain

## What is Swastik Blockchain
Swastik is a Layer 2 blockchain
built on Optimism network.
SWC (Swastik Coin) is its native
cryptocurrency powering a virtual
world economy.

## Swastik Coin (SWC)
- Symbol: SWC
- Initial Supply: 1,000,000,000 SWC
- Maximum Supply: 100,000,000,000 SWC
- Network: Optimism L2
- Expandable supply by owner
- Hard capped at 100 billion forever

## Smart Contracts

SWCCoin.sol
- Native ERC-20 cryptocurrency
- Mintable up to max supply
- Burnable by any holder

SWCValidator.sol
- Manages blockchain validators
- Validators earn SWC rewards
- Prevents double validation

SWCRegistry.sol
- Wallet username system
- Send SWC using username
- Profile management

SWCBridge.sol
- Cross chain asset bridge
- Deposit and withdraw SWC
- Emergency pause system

## Contract Addresses

Optimism Sepolia Testnet:
SWCCoin:      TBD after deployment
SWCValidator: TBD after deployment
SWCRegistry:  TBD after deployment
SWCBridge:    TBD after deployment

## How to Add SWC to MetaMask
1. Open MetaMask
2. Switch to Optimism network
3. Click Import Token
4. Paste SWCCoin contract address
5. Symbol: SWC
6. Decimals: 18
7. Click Add Token

## Run Locally
npm install
npx hardhat compile
npx hardhat test

## Deploy to Testnet
1. Add private key to .env file
2. Get free ETH: faucet.optimism.io
3. Run:
npx hardhat run scripts/deploy.js
--network optimismSepolia

## Tech Stack
- Solidity 0.8.24
- Hardhat
- OpenZeppelin v5
- Optimism L2
- Ethers.js

## License
MIT
