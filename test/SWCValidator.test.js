const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("SWCValidator", function() {

  let swcCoin;
  let swcValidator;
  let owner;
  let validator1;
  let validator2;
  let nonValidator;

  beforeEach(async function() {
    [owner, validator1, validator2, nonValidator] =
      await ethers.getSigners();

    const SWCCoin = await ethers.getContractFactory("SWCCoin");
    swcCoin = await SWCCoin.deploy(owner.address);
    await swcCoin.waitForDeployment();

    const SWCValidator = await ethers.getContractFactory("SWCValidator");
    swcValidator = await SWCValidator.deploy(
      await swcCoin.getAddress(),
      owner.address
    );
    await swcValidator.waitForDeployment();

    // Transfer SWC to validator contract for rewards
    await swcCoin.transfer(
      await swcValidator.getAddress(),
      ethers.parseEther("1000000")
    );
  });

  describe("Deployment", function() {
    it("should deploy with correct SWCCoin address", async function() {
      expect(await swcValidator.swcCoin()).to.equal(await swcCoin.getAddress());
    });
    it("should set reward per validation to 1 SWC", async function() {
      expect(await swcValidator.rewardPerValidation()).to.equal(ethers.parseEther("1"));
    });
    it("should start with zero validators", async function() {
      expect(await swcValidator.totalValidatorsCount()).to.equal(0n);
    });
    it("should set owner correctly", async function() {
      expect(await swcValidator.owner()).to.equal(owner.address);
    });
    it("should start with zero total validations", async function() {
      expect(await swcValidator.totalValidationsCount()).to.equal(0n);
    });
  });

  describe("Adding Validators", function() {
    it("owner can add validator with name", async function() {
      await swcValidator.addValidator(validator1.address, "Node1");
      const info = await swcValidator.getValidatorInfo(validator1.address);
      expect(info.validatorName).to.equal("Node1");
    });
    it("validator count increases after adding", async function() {
      await swcValidator.addValidator(validator1.address, "Node1");
      expect(await swcValidator.totalValidatorsCount()).to.equal(1n);
    });
    it("isApprovedValidator returns true after add", async function() {
      await swcValidator.addValidator(validator1.address, "Node1");
      expect(await swcValidator.isApprovedValidator(validator1.address)).to.equal(true);
    });
    it("isActiveValidator returns true after add", async function() {
      await swcValidator.addValidator(validator1.address, "Node1");
      expect(await swcValidator.isActiveValidator(validator1.address)).to.equal(true);
    });
    it("validator info stored correctly", async function() {
      await swcValidator.addValidator(validator1.address, "Node1");
      const info = await swcValidator.getValidatorInfo(validator1.address);
      expect(info.validatorAddress).to.equal(validator1.address);
      expect(info.validatorName).to.equal("Node1");
      expect(info.totalValidations).to.equal(0n);
      expect(info.totalRewardsEarned).to.equal(0n);
      expect(info.isActive).to.equal(true);
    });
    it("validator joined date recorded", async function() {
      await swcValidator.addValidator(validator1.address, "Node1");
      const info = await swcValidator.getValidatorInfo(validator1.address);
      expect(info.joinedDate).to.be.gt(0n);
    });
    it("cannot add zero address", async function() {
      await expect(swcValidator.addValidator(ethers.ZeroAddress, "Node0")).to.be.revertedWith("SWCValidator: zero address");
    });
    it("cannot add same validator twice", async function() {
      await swcValidator.addValidator(validator1.address, "Node1");
      await expect(swcValidator.addValidator(validator1.address, "Node1_2")).to.be.revertedWith("SWCValidator: already a validator");
    });
    it("non-owner cannot add validator", async function() {
      await expect(swcValidator.connect(nonValidator).addValidator(validator1.address, "Node1")).to.be.reverted;
    });
    it("cannot add validator with empty name", async function() {
      await expect(swcValidator.addValidator(validator1.address, "")).to.be.revertedWith("SWCValidator: name cannot be empty");
    });
    it("getAllValidators includes new validator", async function() {
      await swcValidator.addValidator(validator1.address, "Node1");
      const list = await swcValidator.getAllValidators();
      expect(list.length).to.equal(1);
      expect(list[0]).to.equal(validator1.address);
    });
  });

  describe("Removing Validators", function() {
    beforeEach(async function() {
      await swcValidator.addValidator(validator1.address, "Node1");
    });

    it("owner can remove a validator", async function() {
      await swcValidator.removeValidator(validator1.address);
      const info = await swcValidator.getValidatorInfo(validator1.address);
      expect(info.isActive).to.equal(false);
    });
    it("isApprovedValidator returns false after remove", async function() {
      await swcValidator.removeValidator(validator1.address);
      expect(await swcValidator.isApprovedValidator(validator1.address)).to.equal(false);
    });
    it("isActiveValidator returns false after remove", async function() {
      await swcValidator.removeValidator(validator1.address);
      expect(await swcValidator.isActiveValidator(validator1.address)).to.equal(false);
    });
    it("validator count decreases after remove", async function() {
      const initialCount = await swcValidator.totalValidatorsCount();
      await swcValidator.removeValidator(validator1.address);
      expect(await swcValidator.totalValidatorsCount()).to.equal(initialCount - 1n);
    });
    it("cannot remove non-existent validator", async function() {
      await expect(swcValidator.removeValidator(validator2.address)).to.be.revertedWith("SWCValidator: not a validator");
    });
    it("non-owner cannot remove validator", async function() {
      await expect(swcValidator.connect(nonValidator).removeValidator(validator1.address)).to.be.reverted;
    });
  });

  describe("Transaction Validation", function() {
    const txHash1 = ethers.id("tx1");
    const txHash2 = ethers.id("tx2");

    beforeEach(async function() {
      await swcValidator.addValidator(validator1.address, "Node1");
    });

    it("approved validator can validate transaction", async function() {
      await swcValidator.connect(validator1).validateTransaction(txHash1);
      expect(await swcValidator.isTransactionValidated(txHash1)).to.equal(true);
    });
    it("validator receives 1 SWC reward", async function() {
      const initialBalance = await swcCoin.balanceOf(validator1.address);
      await swcValidator.connect(validator1).validateTransaction(txHash1);
      const reward = await swcValidator.rewardPerValidation();
      expect(await swcCoin.balanceOf(validator1.address)).to.equal(initialBalance + reward);
    });
    it("validator balance increases after validation", async function() {
      const initialBalance = await swcCoin.balanceOf(validator1.address);
      await swcValidator.connect(validator1).validateTransaction(txHash1);
      expect(await swcCoin.balanceOf(validator1.address)).to.be.gt(initialBalance);
    });
    it("transaction marked as validated", async function() {
      await swcValidator.connect(validator1).validateTransaction(txHash1);
      expect(await swcValidator.validatedTransactions(txHash1)).to.equal(true);
    });
    it("totalValidations increases after validation", async function() {
      const initialTotal = await swcValidator.totalValidationsCount();
      await swcValidator.connect(validator1).validateTransaction(txHash1);
      expect(await swcValidator.totalValidationsCount()).to.equal(initialTotal + 1n);
    });
    it("validator totalValidations increases", async function() {
      await swcValidator.connect(validator1).validateTransaction(txHash1);
      const info = await swcValidator.getValidatorInfo(validator1.address);
      expect(info.totalValidations).to.equal(1n);
    });
    it("non-validator cannot validate", async function() {
      await expect(swcValidator.connect(nonValidator).validateTransaction(txHash1)).to.be.revertedWith("SWCValidator: not approved validator");
    });
    it("same transaction cannot be validated twice", async function() {
      await swcValidator.connect(validator1).validateTransaction(txHash1);
      await expect(swcValidator.connect(validator1).validateTransaction(txHash1)).to.be.revertedWith("SWCValidator: already validated");
    });
    it("removed validator cannot validate", async function() {
      await swcValidator.removeValidator(validator1.address);
      await expect(swcValidator.connect(validator1).validateTransaction(txHash1)).to.be.reverted;
    });
    it("isTransactionValidated returns true after", async function() {
      await swcValidator.connect(validator1).validateTransaction(txHash1);
      expect(await swcValidator.isTransactionValidated(txHash1)).to.equal(true);
    });
  });

  describe("Rewards", function() {
    const txHash1 = ethers.id("tx1");
    const txHash2 = ethers.id("tx2");

    beforeEach(async function() {
      await swcValidator.addValidator(validator1.address, "Node1");
    });

    it("getValidatorRewards returns correct amount", async function() {
      await swcValidator.connect(validator1).validateTransaction(txHash1);
      expect(await swcValidator.getValidatorRewards(validator1.address)).to.equal(ethers.parseEther("1"));
    });
    it("rewards accumulate over multiple validations", async function() {
      await swcValidator.connect(validator1).validateTransaction(txHash1);
      await swcValidator.connect(validator1).validateTransaction(txHash2);
      expect(await swcValidator.getValidatorRewards(validator1.address)).to.equal(ethers.parseEther("2"));
    });
    it("owner can update reward amount", async function() {
      await swcValidator.updateRewardAmount(ethers.parseEther("2"));
      expect(await swcValidator.rewardPerValidation()).to.equal(ethers.parseEther("2"));
    });
    it("non-owner cannot update reward", async function() {
      await expect(swcValidator.connect(nonValidator).updateRewardAmount(ethers.parseEther("2"))).to.be.reverted;
    });
    it("cannot set reward to zero", async function() {
      await expect(swcValidator.updateRewardAmount(0)).to.be.revertedWith("SWCValidator: reward must be greater than 0");
    });
  });

});
