const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("SWCBridge", function() {

  let swcCoin;
  let swcBridge;
  let owner;
  let user1;
  let user2;

  const MIN_DEPOSIT = ethers.parseEther("1");
  const MAX_DEPOSIT = ethers.parseEther("10000000");

  beforeEach(async function() {
    [owner, user1, user2] = await ethers.getSigners();

    const SWCCoin = await ethers.getContractFactory("SWCCoin");
    swcCoin = await SWCCoin.deploy(owner.address);
    await swcCoin.waitForDeployment();

    const SWCBridge = await ethers.getContractFactory("SWCBridge");
    swcBridge = await SWCBridge.deploy(
      await swcCoin.getAddress(),
      owner.address
    );
    await swcBridge.waitForDeployment();

    // Give user1 and user2 some SWC for testing
    await swcCoin.transfer(user1.address,
      ethers.parseEther("100000"));
    await swcCoin.transfer(user2.address,
      ethers.parseEther("100000"));
  });

  describe("Deployment", function() {
    it("should deploy with correct SWCCoin address", async function() {
      expect(await swcBridge.swcCoin()).to.equal(await swcCoin.getAddress());
    });
    it("minimum deposit should be 1 SWC", async function() {
      expect(await swcBridge.minimumDeposit()).to.equal(MIN_DEPOSIT);
    });
    it("maximum deposit should be 10 million SWC", async function() {
      expect(await swcBridge.maximumDeposit()).to.equal(MAX_DEPOSIT);
    });
    it("total locked SWC should start at zero", async function() {
      expect(await swcBridge.getTotalLockedSWC()).to.equal(0n);
    });
    it("bridge should start active", async function() {
      expect(await swcBridge.isBridgeActive()).to.equal(true);
    });
    it("owner should be set correctly", async function() {
      expect(await swcBridge.owner()).to.equal(owner.address);
    });
  });

  describe("Deposits", function() {
    beforeEach(async function() {
      await swcCoin.connect(user1).approve(await swcBridge.getAddress(), ethers.parseEther("100000"));
    });

    it("user can deposit SWC into bridge", async function() {
      await swcBridge.connect(user1).deposit(ethers.parseEther("100"));
      expect(await swcBridge.getDepositedAmount(user1.address)).to.equal(ethers.parseEther("100"));
    });
    it("deposited amount tracked correctly", async function() {
      await swcBridge.connect(user1).deposit(ethers.parseEther("100"));
      expect(await swcBridge.getDepositedAmount(user1.address)).to.equal(ethers.parseEther("100"));
    });
    it("total locked SWC increases after deposit", async function() {
      await swcBridge.connect(user1).deposit(ethers.parseEther("100"));
      expect(await swcBridge.getTotalLockedSWC()).to.equal(ethers.parseEther("100"));
    });
    it("SWC transfers from user to bridge contract", async function() {
      const initialBalance = await swcCoin.balanceOf(user1.address);
      await swcBridge.connect(user1).deposit(ethers.parseEther("100"));
      expect(await swcCoin.balanceOf(user1.address)).to.equal(initialBalance - ethers.parseEther("100"));
    });
    it("bridge SWC balance increases after deposit", async function() {
      await swcBridge.connect(user1).deposit(ethers.parseEther("100"));
      expect(await swcBridge.getBridgeBalance()).to.equal(ethers.parseEther("100"));
    });
    it("deposit history recorded correctly", async function() {
      await swcBridge.connect(user1).deposit(ethers.parseEther("100"));
      const history = await swcBridge.getDepositHistory(user1.address);
      expect(history.length).to.equal(1);
      expect(history[0].amount).to.equal(ethers.parseEther("100"));
    });
    it("deposit count increases after deposit", async function() {
      await swcBridge.connect(user1).deposit(ethers.parseEther("100"));
      expect(await swcBridge.getDepositCount(user1.address)).to.equal(1n);
    });
    it("total deposits count increases", async function() {
      await swcBridge.connect(user1).deposit(ethers.parseEther("100"));
      const stats = await swcBridge.getBridgeStats();
      expect(stats.totalDepositsCount).to.equal(1n);
    });
    it("multiple deposits accumulate correctly", async function() {
      await swcBridge.connect(user1).deposit(ethers.parseEther("100"));
      await swcBridge.connect(user1).deposit(ethers.parseEther("50"));
      expect(await swcBridge.getDepositedAmount(user1.address)).to.equal(ethers.parseEther("150"));
    });
    it("cannot deposit below minimum 1 SWC", async function() {
      await expect(swcBridge.connect(user1).deposit(ethers.parseEther("0.5"))).to.be.revertedWith("SWCBridge: amount below minimum");
    });
    it("cannot deposit above maximum 10M SWC", async function() {
      await expect(swcBridge.connect(user1).deposit(MAX_DEPOSIT + 1n)).to.be.revertedWith("SWCBridge: amount above maximum");
    });
    it("cannot deposit without token approval", async function() {
      await expect(swcBridge.connect(user2).deposit(ethers.parseEther("100"))).to.be.revertedWith("SWCBridge: insufficient allowance");
    });
    it("cannot deposit when bridge is paused", async function() {
      await swcBridge.pauseBridge();
      await expect(swcBridge.connect(user1).deposit(ethers.parseEther("100"))).to.be.revertedWith("SWCBridge: bridge is paused");
    });
    it("totalVolumeProcessed increases after deposit", async function() {
      await swcBridge.connect(user1).deposit(ethers.parseEther("100"));
      const stats = await swcBridge.getBridgeStats();
      expect(stats.totalVolumeProcessed).to.equal(ethers.parseEther("100"));
    });
  });

  describe("Withdrawals", function() {
    beforeEach(async function() {
      await swcCoin.connect(user1).approve(await swcBridge.getAddress(), ethers.parseEther("100000"));
      await swcBridge.connect(user1).deposit(ethers.parseEther("1000"));
    });

    it("user can withdraw their deposited SWC", async function() {
      await swcBridge.connect(user1).withdraw(ethers.parseEther("100"));
      expect(await swcBridge.getDepositedAmount(user1.address)).to.equal(ethers.parseEther("900"));
    });
    it("deposited amount decreases after withdraw", async function() {
      await swcBridge.connect(user1).withdraw(ethers.parseEther("100"));
      expect(await swcBridge.getDepositedAmount(user1.address)).to.equal(ethers.parseEther("900"));
    });
    it("total locked SWC decreases after withdraw", async function() {
      const initialLocked = await swcBridge.getTotalLockedSWC();
      await swcBridge.connect(user1).withdraw(ethers.parseEther("100"));
      expect(await swcBridge.getTotalLockedSWC()).to.equal(initialLocked - ethers.parseEther("100"));
    });
    it("SWC returns to user wallet after withdraw", async function() {
      const initialBalance = await swcCoin.balanceOf(user1.address);
      await swcBridge.connect(user1).withdraw(ethers.parseEther("100"));
      expect(await swcCoin.balanceOf(user1.address)).to.equal(initialBalance + ethers.parseEther("100"));
    });
    it("partial withdrawal works correctly", async function() {
      await swcBridge.connect(user1).withdraw(ethers.parseEther("500"));
      expect(await swcBridge.getDepositedAmount(user1.address)).to.equal(ethers.parseEther("500"));
    });
    it("full withdrawal works correctly", async function() {
      await swcBridge.connect(user1).withdraw(ethers.parseEther("1000"));
      expect(await swcBridge.getDepositedAmount(user1.address)).to.equal(0n);
    });
    it("cannot withdraw more than deposited amount", async function() {
      await expect(swcBridge.connect(user1).withdraw(ethers.parseEther("1001"))).to.be.revertedWith("SWCBridge: insufficient deposited balance");
    });
    it("cannot withdraw zero amount", async function() {
      await expect(swcBridge.connect(user1).withdraw(0)).to.be.revertedWith("SWCBridge: amount must be positive");
    });
    it("cannot withdraw when bridge is paused", async function() {
      await swcBridge.pauseBridge();
      await expect(swcBridge.connect(user1).withdraw(ethers.parseEther("100"))).to.be.revertedWith("SWCBridge: bridge is paused");
    });
    it("total withdrawals count increases", async function() {
      await swcBridge.connect(user1).withdraw(ethers.parseEther("100"));
      const stats = await swcBridge.getBridgeStats();
      expect(stats.totalWithdrawalsCount).to.equal(1n);
    });
    it("user balance correct after withdraw", async function() {
      const initialBalance = await swcCoin.balanceOf(user1.address);
      await swcBridge.connect(user1).withdraw(ethers.parseEther("100"));
      expect(await swcCoin.balanceOf(user1.address)).to.equal(initialBalance + ethers.parseEther("100"));
    });
  });

  describe("Bridge Stats", function() {
    beforeEach(async function() {
      await swcCoin.connect(user1).approve(await swcBridge.getAddress(), ethers.parseEther("100000"));
      await swcBridge.connect(user1).deposit(ethers.parseEther("1000"));
    });

    it("getBridgeStats returns correct values", async function() {
      const stats = await swcBridge.getBridgeStats();
      expect(stats.totalDepositsCount).to.equal(1n);
      expect(stats.totalLockedSWC).to.equal(ethers.parseEther("1000"));
      expect(stats.totalVolumeProcessed).to.equal(ethers.parseEther("1000"));
      expect(stats.totalWithdrawalsCount).to.equal(0n);
    });
    it("getBridgeBalance returns actual SWC balance", async function() {
      expect(await swcBridge.getBridgeBalance()).to.equal(ethers.parseEther("1000"));
    });
    it("getTotalLockedSWC matches stats", async function() {
      const stats = await swcBridge.getBridgeStats();
      expect(await swcBridge.getTotalLockedSWC()).to.equal(stats.totalLockedSWC);
    });
    it("stats update correctly after deposits", async function() {
      await swcBridge.connect(user1).deposit(ethers.parseEther("500"));
      const stats = await swcBridge.getBridgeStats();
      expect(stats.totalLockedSWC).to.equal(ethers.parseEther("1500"));
      expect(stats.totalDepositsCount).to.equal(2n);
      expect(stats.totalVolumeProcessed).to.equal(ethers.parseEther("1500"));
    });
    it("stats update correctly after withdrawals", async function() {
      await swcBridge.connect(user1).withdraw(ethers.parseEther("500"));
      const stats = await swcBridge.getBridgeStats();
      expect(stats.totalLockedSWC).to.equal(ethers.parseEther("500"));
      expect(stats.totalWithdrawalsCount).to.equal(1n);
      expect(stats.totalVolumeProcessed).to.equal(ethers.parseEther("1500"));
    });
  });

  describe("Admin Functions", function() {
    it("owner can pause bridge", async function() {
      await swcBridge.pauseBridge();
      expect(await swcBridge.isBridgeActive()).to.equal(false);
    });
    it("isBridgeActive returns false when paused", async function() {
      await swcBridge.pauseBridge();
      expect(await swcBridge.isBridgeActive()).to.equal(false);
    });
    it("cannot pause already paused bridge", async function() {
      await swcBridge.pauseBridge();
      await expect(swcBridge.pauseBridge()).to.be.revertedWith("SWCBridge: already paused");
    });
    it("owner can unpause bridge", async function() {
      await swcBridge.pauseBridge();
      await swcBridge.unpauseBridge();
      expect(await swcBridge.isBridgeActive()).to.equal(true);
    });
    it("isBridgeActive returns true after unpause", async function() {
      await swcBridge.pauseBridge();
      await swcBridge.unpauseBridge();
      expect(await swcBridge.isBridgeActive()).to.equal(true);
    });
    it("cannot unpause already active bridge", async function() {
      await expect(swcBridge.unpauseBridge()).to.be.revertedWith("SWCBridge: already active");
    });
    it("non-owner cannot pause bridge", async function() {
      await expect(swcBridge.connect(user1).pauseBridge()).to.be.reverted;
    });
    it("non-owner cannot unpause bridge", async function() {
      await swcBridge.pauseBridge();
      await expect(swcBridge.connect(user1).unpauseBridge()).to.be.reverted;
    });
    it("owner can update deposit limits", async function() {
      await swcBridge.updateLimits(ethers.parseEther("2"), ethers.parseEther("20000000"));
      expect(await swcBridge.minimumDeposit()).to.equal(ethers.parseEther("2"));
      expect(await swcBridge.maximumDeposit()).to.equal(ethers.parseEther("20000000"));
    });
    it("new minimum must be positive", async function() {
      await expect(swcBridge.updateLimits(0, MAX_DEPOSIT)).to.be.revertedWith("SWCBridge: minimum must be positive");
    });
    it("new maximum must exceed minimum", async function() {
      await expect(swcBridge.updateLimits(MAX_DEPOSIT, MIN_DEPOSIT)).to.be.revertedWith("SWCBridge: maximum must exceed minimum");
    });
    it("non-owner cannot update limits", async function() {
      await expect(swcBridge.connect(user1).updateLimits(MIN_DEPOSIT, MAX_DEPOSIT)).to.be.reverted;
    });
  });

});
