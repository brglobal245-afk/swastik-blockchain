const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("SWCRegistry", function() {

  let swcRegistry;
  let owner;
  let user1;
  let user2;
  let user3;

  beforeEach(async function() {
    [owner, user1, user2, user3] =
      await ethers.getSigners();

    const SWCRegistry = await ethers.getContractFactory("SWCRegistry");
    swcRegistry = await SWCRegistry.deploy(owner.address);
    await swcRegistry.waitForDeployment();
  });

  describe("Deployment", function() {
    it("should deploy with zero registered wallets", async function() {
      expect(await swcRegistry.getTotalWallets()).to.equal(0n);
    });
    it("should deploy with zero active wallets", async function() {
      expect(await swcRegistry.getTotalActiveWallets()).to.equal(0n);
    });
    it("should set owner correctly", async function() {
      expect(await swcRegistry.owner()).to.equal(owner.address);
    });
    it("MIN_USERNAME_LENGTH should be 3", async function() {
      expect(await swcRegistry.MIN_USERNAME_LENGTH()).to.equal(3n);
    });
    it("MAX_USERNAME_LENGTH should be 20", async function() {
      expect(await swcRegistry.MAX_USERNAME_LENGTH()).to.equal(20n);
    });
  });

  describe("Wallet Registration", function() {
    it("user can register with valid username", async function() {
      await swcRegistry.connect(user1).registerWallet("user1", "User One");
      expect(await swcRegistry.isWalletRegistered(user1.address)).to.equal(true);
    });
    it("registration saves username correctly", async function() {
      await swcRegistry.connect(user1).registerWallet("user1", "User One");
      const profile = await swcRegistry.getProfile(user1.address);
      expect(profile.username).to.equal("user1");
    });
    it("registration saves display name correctly", async function() {
      await swcRegistry.connect(user1).registerWallet("user1", "User One");
      const profile = await swcRegistry.getProfile(user1.address);
      expect(profile.displayName).to.equal("User One");
    });
    it("registration date set to current timestamp", async function() {
      await swcRegistry.connect(user1).registerWallet("user1", "User One");
      const profile = await swcRegistry.getProfile(user1.address);
      expect(profile.registrationDate).to.be.gt(0n);
    });
    it("isWalletRegistered returns true after register", async function() {
      await swcRegistry.connect(user1).registerWallet("user1", "User One");
      expect(await swcRegistry.isWalletRegistered(user1.address)).to.equal(true);
    });
    it("total registered wallets increases", async function() {
      await swcRegistry.connect(user1).registerWallet("user1", "User One");
      expect(await swcRegistry.getTotalWallets()).to.equal(1n);
    });
    it("total active wallets increases", async function() {
      await swcRegistry.connect(user1).registerWallet("user1", "User One");
      expect(await swcRegistry.getTotalActiveWallets()).to.equal(1n);
    });
    it("username to address mapping correct", async function() {
      await swcRegistry.connect(user1).registerWallet("user1", "User One");
      expect(await swcRegistry.getAddressByUsername("user1")).to.equal(user1.address);
    });
    it("usernameTaken set to true after register", async function() {
      await swcRegistry.connect(user1).registerWallet("user1", "User One");
      expect(await swcRegistry.usernameTaken("user1")).to.equal(true);
    });
  });

  describe("Username Validation", function() {
    it("username of exactly 3 chars accepted", async function() {
      await swcRegistry.connect(user1).registerWallet("abc", "User One");
      expect(await swcRegistry.isWalletRegistered(user1.address)).to.equal(true);
    });
    it("username of exactly 20 chars accepted", async function() {
      await swcRegistry.connect(user1).registerWallet("abcdefghijklmnopqrst", "User One");
      expect(await swcRegistry.isWalletRegistered(user1.address)).to.equal(true);
    });
    it("username of 2 chars rejected", async function() {
      await expect(swcRegistry.connect(user1).registerWallet("ab", "User One")).to.be.revertedWith("SWCRegistry: username too short");
    });
    it("username of 21 chars rejected", async function() {
      await expect(swcRegistry.connect(user1).registerWallet("abcdefghijklmnopqrstu", "User One")).to.be.revertedWith("SWCRegistry: username too long");
    });
    it("username with uppercase letters rejected", async function() {
      await expect(swcRegistry.connect(user1).registerWallet("User1", "User One")).to.be.revertedWith("SWCRegistry: invalid character in username");
    });
    it("username with spaces rejected", async function() {
      await expect(swcRegistry.connect(user1).registerWallet("usr 1", "User One")).to.be.revertedWith("SWCRegistry: invalid character in username");
    });
    it("username with special chars rejected", async function() {
      await expect(swcRegistry.connect(user1).registerWallet("usr!", "User One")).to.be.revertedWith("SWCRegistry: invalid character in username");
    });
    it("username with @ symbol rejected", async function() {
      await expect(swcRegistry.connect(user1).registerWallet("usr@1", "User One")).to.be.revertedWith("SWCRegistry: invalid character in username");
    });
    it("username with hyphen rejected", async function() {
      await expect(swcRegistry.connect(user1).registerWallet("usr-1", "User One")).to.be.revertedWith("SWCRegistry: invalid character in username");
    });
    it("numbers in username accepted", async function() {
      await swcRegistry.connect(user1).registerWallet("user123", "User One");
      expect(await swcRegistry.isWalletRegistered(user1.address)).to.equal(true);
    });
    it("underscore in username accepted", async function() {
      await swcRegistry.connect(user1).registerWallet("user_1", "User One");
      expect(await swcRegistry.isWalletRegistered(user1.address)).to.equal(true);
    });
    it("duplicate username rejected", async function() {
      await swcRegistry.connect(user1).registerWallet("user1", "User One");
      await expect(swcRegistry.connect(user2).registerWallet("user1", "User Two")).to.be.revertedWith("SWCRegistry: username already taken");
    });
    it("same wallet cannot register twice", async function() {
      await swcRegistry.connect(user1).registerWallet("user1", "User One");
      await expect(swcRegistry.connect(user1).registerWallet("user2", "User One")).to.be.revertedWith("SWCRegistry: already registered");
    });
  });

  describe("Profile Functions", function() {
    beforeEach(async function() {
      await swcRegistry.connect(user1).registerWallet("user1", "User One");
    });

    it("getProfile returns correct wallet info", async function() {
      const profile = await swcRegistry.getProfile(user1.address);
      expect(profile.username).to.equal("user1");
    });
    it("getProfile fails for unregistered wallet", async function() {
      await expect(swcRegistry.getProfile(user2.address)).to.be.revertedWith("SWCRegistry: wallet not registered");
    });
    it("getAddressByUsername returns correct address", async function() {
      expect(await swcRegistry.getAddressByUsername("user1")).to.equal(user1.address);
    });
    it("getAddressByUsername fails for unknown username", async function() {
      await expect(swcRegistry.getAddressByUsername("user2")).to.be.revertedWith("SWCRegistry: username not found");
    });
    it("getUsernameByAddress returns correct username", async function() {
      expect(await swcRegistry.getUsernameByAddress(user1.address)).to.equal("user1");
    });
    it("searchUsername returns true for taken username", async function() {
      const result = await swcRegistry.searchUsername("user1");
      expect(result.exists).to.equal(true);
    });
    it("searchUsername returns false for free username", async function() {
      const result = await swcRegistry.searchUsername("user2");
      expect(result.exists).to.equal(false);
    });
    it("searchUsername returns correct address", async function() {
      const result = await swcRegistry.searchUsername("user1");
      expect(result.walletAddress).to.equal(user1.address);
    });
  });

  describe("Profile Updates", function() {
    beforeEach(async function() {
      await swcRegistry.connect(user1).registerWallet("user1", "User One");
    });

    it("user can update their own display name", async function() {
      await swcRegistry.connect(user1).updateDisplayName("New Name");
      const profile = await swcRegistry.getProfile(user1.address);
      expect(profile.displayName).to.equal("New Name");
    });
    it("unregistered user cannot update display name", async function() {
      await expect(swcRegistry.connect(user2).updateDisplayName("New Name")).to.be.revertedWith("SWCRegistry: not registered");
    });
    it("cannot set empty display name", async function() {
      await expect(swcRegistry.connect(user1).updateDisplayName("")).to.be.revertedWith("SWCRegistry: display name required");
    });
    it("owner can update last active timestamp", async function() {
      await swcRegistry.updateLastActive(user1.address);
      const profile = await swcRegistry.getProfile(user1.address);
      expect(profile.totalTransactions).to.equal(1n);
    });
    it("transaction count increases after update", async function() {
      await swcRegistry.updateLastActive(user1.address);
      await swcRegistry.updateLastActive(user1.address);
      const profile = await swcRegistry.getProfile(user1.address);
      expect(profile.totalTransactions).to.equal(2n);
    });
  });

  describe("Admin Functions", function() {
    beforeEach(async function() {
      await swcRegistry.connect(user1).registerWallet("user1", "User One");
    });

    it("owner can verify a registered wallet", async function() {
      await swcRegistry.verifyWallet(user1.address);
      const profile = await swcRegistry.getProfile(user1.address);
      expect(profile.isVerified).to.equal(true);
    });
    it("verified status set to true after verify", async function() {
      await swcRegistry.verifyWallet(user1.address);
      const profile = await swcRegistry.getProfile(user1.address);
      expect(profile.isVerified).to.equal(true);
    });
    it("cannot verify unregistered wallet", async function() {
      await expect(swcRegistry.verifyWallet(user2.address)).to.be.revertedWith("SWCRegistry: wallet not registered");
    });
    it("cannot verify already verified wallet", async function() {
      await swcRegistry.verifyWallet(user1.address);
      await expect(swcRegistry.verifyWallet(user1.address)).to.be.revertedWith("SWCRegistry: already verified");
    });
    it("non-owner cannot verify wallet", async function() {
      await expect(swcRegistry.connect(user2).verifyWallet(user1.address)).to.be.reverted;
    });
    it("owner can deactivate a wallet", async function() {
      await swcRegistry.deactivateWallet(user1.address);
      const profile = await swcRegistry.getProfile(user1.address);
      expect(profile.isActive).to.equal(false);
    });
    it("isActive set to false after deactivate", async function() {
      await swcRegistry.deactivateWallet(user1.address);
      const profile = await swcRegistry.getProfile(user1.address);
      expect(profile.isActive).to.equal(false);
    });
    it("active wallet count decreases after deactivate", async function() {
      const initialCount = await swcRegistry.getTotalActiveWallets();
      await swcRegistry.deactivateWallet(user1.address);
      expect(await swcRegistry.getTotalActiveWallets()).to.equal(initialCount - 1n);
    });
    it("owner can reactivate a wallet", async function() {
      await swcRegistry.deactivateWallet(user1.address);
      await swcRegistry.reactivateWallet(user1.address);
      const profile = await swcRegistry.getProfile(user1.address);
      expect(profile.isActive).to.equal(true);
    });
    it("isActive set to true after reactivate", async function() {
      await swcRegistry.deactivateWallet(user1.address);
      await swcRegistry.reactivateWallet(user1.address);
      const profile = await swcRegistry.getProfile(user1.address);
      expect(profile.isActive).to.equal(true);
    });
    it("non-owner cannot deactivate wallet", async function() {
      await expect(swcRegistry.connect(user2).deactivateWallet(user1.address)).to.be.reverted;
    });
    it("cannot deactivate already inactive wallet", async function() {
      await swcRegistry.deactivateWallet(user1.address);
      await expect(swcRegistry.deactivateWallet(user1.address)).to.be.revertedWith("SWCRegistry: wallet already inactive");
    });
    it("cannot reactivate already active wallet", async function() {
      await expect(swcRegistry.reactivateWallet(user1.address)).to.be.revertedWith("SWCRegistry: wallet already active");
    });
  });

});
