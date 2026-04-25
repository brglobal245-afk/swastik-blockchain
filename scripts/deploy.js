const { ethers, network } = require("hardhat");
const fs = require("fs");

async function main() {

  console.log("=================================");
  console.log("  SWASTIK BLOCKCHAIN DEPLOYMENT  ");
  console.log("=================================");

  const [deployer] = await ethers.getSigners();

  console.log("\nDeployer address:", deployer.address);

  const balance = await ethers.provider
    .getBalance(deployer.address);
  console.log("Deployer ETH balance:",
    ethers.formatEther(balance), "ETH");

  if (balance === 0n) {
    throw new Error(
      "Deployer has no ETH. Get test ETH first."
    );
  }

  console.log("\n=================================");
  console.log("Step 1: Deploying SWCCoin");
  console.log("=================================");

  const SWCCoin = await ethers.getContractFactory("SWCCoin");
  const swcCoin = await SWCCoin.deploy(deployer.address);
  await swcCoin.waitForDeployment();
  const swcCoinAddress = await swcCoin.getAddress();

  console.log("SWCCoin deployed at:", swcCoinAddress);

  const totalSupply = await swcCoin.totalSupply();
  console.log("Total SWC supply:",
    ethers.formatEther(totalSupply), "SWC");

  console.log("\n=================================");
  console.log("Step 2: Deploying SWCValidator");
  console.log("=================================");

  const SWCValidator = await ethers
    .getContractFactory("SWCValidator");
  const swcValidator = await SWCValidator.deploy(
    swcCoinAddress,
    deployer.address
  );
  await swcValidator.waitForDeployment();
  const swcValidatorAddress = await swcValidator.getAddress();

  console.log("SWCValidator deployed at:",
    swcValidatorAddress);

  console.log("\n=================================");
  console.log("Step 3: Funding Validator Rewards");
  console.log("=================================");

  const rewardFund = ethers.parseEther("10000000");
  const fundTx = await swcCoin.transfer(
    swcValidatorAddress,
    rewardFund
  );
  await fundTx.wait();

  console.log("Transferred 10,000,000 SWC",
    "to Validator contract for rewards");

  console.log("\n=================================");
  console.log("Step 4: Deploying SWCRegistry");
  console.log("=================================");

  const SWCRegistry = await ethers
    .getContractFactory("SWCRegistry");
  const swcRegistry = await SWCRegistry.deploy(
    deployer.address
  );
  await swcRegistry.waitForDeployment();
  const swcRegistryAddress = await swcRegistry.getAddress();

  console.log("SWCRegistry deployed at:",
    swcRegistryAddress);

  console.log("\n=================================");
  console.log("Step 5: Deploying SWCBridge");
  console.log("=================================");

  const SWCBridge = await ethers
    .getContractFactory("SWCBridge");
  const swcBridge = await SWCBridge.deploy(
    swcCoinAddress,
    deployer.address
  );
  await swcBridge.waitForDeployment();
  const swcBridgeAddress = await swcBridge.getAddress();

  console.log("SWCBridge deployed at:",
    swcBridgeAddress);

  console.log("\n=================================");
  console.log("Step 6: Adding Genesis Validator");
  console.log("=================================");

  const addValidatorTx = await swcValidator.addValidator(
    deployer.address,
    "Swastik Genesis Validator"
  );
  await addValidatorTx.wait();

  console.log("Genesis validator added:",
    deployer.address);

  console.log("\n=================================");
  console.log("Step 7: Registering Genesis Wallet");
  console.log("=================================");

  const registerTx = await swcRegistry.registerWallet(
    "swastik",
    "Swastik Blockchain"
  );
  await registerTx.wait();

  console.log("Genesis wallet registered",
    "with username: swastik");

  console.log("\n=================================");
  console.log("Step 8: Saving Deployment Data");
  console.log("=================================");

  const deploymentData = {
    blockchain: "Swastik Blockchain",
    network: network.name,
    chainId: network.config.chainId,
    deployedAt: new Date().toISOString(),
    deployer: deployer.address,
    contracts: {
      SWCCoin: {
        address: swcCoinAddress,
        name: "Swastik Coin",
        symbol: "SWC",
        initialSupply: "1,000,000,000 SWC",
        maxSupply: "100,000,000,000 SWC",
        decimals: 18
      },
      SWCValidator: {
        address: swcValidatorAddress,
        rewardFunded: "10,000,000 SWC",
        rewardPerValidation: "1 SWC"
      },
      SWCRegistry: {
        address: swcRegistryAddress
      },
      SWCBridge: {
        address: swcBridgeAddress,
        minimumDeposit: "1 SWC",
        maximumDeposit: "10,000,000 SWC"
      }
    },
    howToAddSWCToMetaMask: {
      step1: "Open MetaMask",
      step2: "Click Import Token",
      step3: "Paste SWCCoin address above",
      step4: "Symbol: SWC",
      step5: "Decimals: 18",
      step6: "Click Add Token"
    }
  };

  fs.writeFileSync(
    "deployed_addresses.json",
    JSON.stringify(deploymentData, null, 2)
  );

  console.log("Saved to deployed_addresses.json");

  console.log("\n=================================");
  console.log("  SWASTIK BLOCKCHAIN DEPLOYED ✅ ");
  console.log("=================================");
  console.log("SWCCoin:      ", swcCoinAddress);
  console.log("SWCValidator: ", swcValidatorAddress);
  console.log("SWCRegistry:  ", swcRegistryAddress);
  console.log("SWCBridge:    ", swcBridgeAddress);
  console.log("=================================");
  console.log("\nView on explorer:");
  console.log("https://sepolia-optimism.etherscan.io");
  console.log("Search each contract address above");
  console.log("=================================");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("\nDeployment failed:", error);
    process.exit(1);
  });
