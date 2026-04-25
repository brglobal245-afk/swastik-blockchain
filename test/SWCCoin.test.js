const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("SWCCoin", function() {

  let swcCoin;
  let owner;
  let addr1;
  let addr2;

  const ONE_SWC = ethers.parseEther("1");
  const HUNDRED_SWC = ethers.parseEther("100");
  const THOUSAND_SWC = ethers.parseEther("1000");
  const INITIAL_SUPPLY = ethers.parseEther("1000000000");
  const MAX_SUPPLY = ethers.parseEther("100000000000");

  beforeEach(async function() {
    [owner, addr1, addr2] = await ethers.getSigners();
    const SWCCoin = await ethers.getContractFactory("SWCCoin");
    swcCoin = await SWCCoin.deploy(owner.address);
    await swcCoin.waitForDeployment();
  });

  describe("Deployment", function() {
    it("should deploy with name Swastik Coin", async function() {
      expect(await swcCoin.name()).to.equal("Swastik Coin");
    });
    it("should deploy with symbol SWC", async function() {
      expect(await swcCoin.symbol()).to.equal("SWC");
    });
    it("should deploy with 18 decimals", async function() {
      expect(await swcCoin.decimals()).to.equal(18n);
    });
    it("should mint 1 billion SWC to owner", async function() {
      expect(await swcCoin.balanceOf(owner.address)).to.equal(INITIAL_SUPPLY);
    });
    it("should set correct MAX_SUPPLY of 100 billion", async function() {
      expect(await swcCoin.MAX_SUPPLY()).to.equal(MAX_SUPPLY);
    });
    it("should set owner correctly", async function() {
      expect(await swcCoin.owner()).to.equal(owner.address);
    });
    it("should have minting enabled at start", async function() {
      expect(await swcCoin.mintingEnabled()).to.equal(true);
    });
    it("should have totalMinted equal to initial supply", async function() {
      expect(await swcCoin.totalMinted()).to.equal(INITIAL_SUPPLY);
    });
    it("should have totalBurned equal to zero", async function() {
      expect(await swcCoin.totalBurned()).to.equal(0n);
    });
  });

  describe("Transfers", function() {
    it("should transfer SWC between wallets correctly", async function() {
      await swcCoin.transfer(addr1.address, HUNDRED_SWC);
      expect(await swcCoin.balanceOf(addr1.address)).to.equal(HUNDRED_SWC);
    });
    it("should update sender balance after transfer", async function() {
      const initialBalance = await swcCoin.balanceOf(owner.address);
      await swcCoin.transfer(addr1.address, HUNDRED_SWC);
      expect(await swcCoin.balanceOf(owner.address)).to.equal(initialBalance - HUNDRED_SWC);
    });
    it("should update receiver balance after transfer", async function() {
      await swcCoin.transfer(addr1.address, HUNDRED_SWC);
      expect(await swcCoin.balanceOf(addr1.address)).to.equal(HUNDRED_SWC);
    });
    it("should fail transfer if balance too low", async function() {
      await expect(swcCoin.connect(addr1).transfer(addr2.address, ONE_SWC)).to.be.reverted;
    });
    it("should fail transfer to zero address", async function() {
      await expect(swcCoin.transfer(ethers.ZeroAddress, ONE_SWC)).to.be.reverted;
    });
    it("should fail transfer of zero amount", async function() {
      await expect(swcCoin.transfer(addr1.address, 0)).to.be.revertedWith("SWC: transfer amount must be positive");
    });
  });

  describe("Minting", function() {
    it("owner can mint additional SWC coins", async function() {
      await swcCoin.mint(addr1.address, HUNDRED_SWC);
      expect(await swcCoin.balanceOf(addr1.address)).to.equal(HUNDRED_SWC);
    });
    it("minted coins go to correct address", async function() {
      await swcCoin.mint(addr2.address, ONE_SWC);
      expect(await swcCoin.balanceOf(addr2.address)).to.equal(ONE_SWC);
    });
    it("total supply increases after mint", async function() {
      const initialSupply = await swcCoin.totalSupply();
      await swcCoin.mint(addr1.address, ONE_SWC);
      expect(await swcCoin.totalSupply()).to.equal(initialSupply + ONE_SWC);
    });
    it("totalMinted variable increases after mint", async function() {
      const initialMinted = await swcCoin.totalMinted();
      await swcCoin.mint(addr1.address, ONE_SWC);
      expect(await swcCoin.totalMinted()).to.equal(initialMinted + ONE_SWC);
    });
    it("non-owner cannot mint coins", async function() {
      await expect(swcCoin.connect(addr1).mint(addr2.address, ONE_SWC)).to.be.reverted;
    });
    it("cannot mint to zero address", async function() {
      await expect(swcCoin.mint(ethers.ZeroAddress, ONE_SWC)).to.be.revertedWith("SWC: mint to zero address");
    });
    it("cannot mint zero amount", async function() {
      await expect(swcCoin.mint(addr1.address, 0)).to.be.revertedWith("SWC: mint amount must be positive");
    });
    it("cannot mint beyond MAX_SUPPLY", async function() {
      const remaining = MAX_SUPPLY - INITIAL_SUPPLY;
      await expect(swcCoin.mint(addr1.address, remaining + 1n)).to.be.revertedWith("SWC: would exceed maximum supply");
    });
    it("minting up to exactly MAX_SUPPLY works", async function() {
      const remaining = MAX_SUPPLY - INITIAL_SUPPLY;
      await swcCoin.mint(addr1.address, remaining);
      expect(await swcCoin.totalSupply()).to.equal(MAX_SUPPLY);
    });
    it("getRemainingMintable decreases after mint", async function() {
      const initialRemaining = await swcCoin.getRemainingMintable();
      await swcCoin.mint(addr1.address, ONE_SWC);
      expect(await swcCoin.getRemainingMintable()).to.equal(initialRemaining - ONE_SWC);
    });
  });

  describe("Burning", function() {
    it("anyone can burn their own SWC", async function() {
      await swcCoin.transfer(addr1.address, HUNDRED_SWC);
      await swcCoin.connect(addr1).burn(ONE_SWC);
      expect(await swcCoin.balanceOf(addr1.address)).to.equal(HUNDRED_SWC - ONE_SWC);
    });
    it("total supply decreases after burn", async function() {
      const initialSupply = await swcCoin.totalSupply();
      await swcCoin.burn(ONE_SWC);
      expect(await swcCoin.totalSupply()).to.equal(initialSupply - ONE_SWC);
    });
    it("totalBurned increases after burn", async function() {
      const initialBurned = await swcCoin.totalBurned();
      await swcCoin.burn(ONE_SWC);
      expect(await swcCoin.totalBurned()).to.equal(initialBurned + ONE_SWC);
    });
    it("balance decreases after burn", async function() {
      const initialBalance = await swcCoin.balanceOf(owner.address);
      await swcCoin.burn(ONE_SWC);
      expect(await swcCoin.balanceOf(owner.address)).to.equal(initialBalance - ONE_SWC);
    });
    it("cannot burn more than balance", async function() {
      await expect(swcCoin.connect(addr1).burn(ONE_SWC)).to.be.reverted;
    });
    it("burnFrom works with correct allowance", async function() {
      await swcCoin.approve(addr1.address, ONE_SWC);
      await swcCoin.connect(addr1).burnFrom(owner.address, ONE_SWC);
      expect(await swcCoin.balanceOf(owner.address)).to.equal(INITIAL_SUPPLY - ONE_SWC);
    });
    it("burnFrom fails without allowance", async function() {
      await expect(swcCoin.connect(addr1).burnFrom(owner.address, ONE_SWC)).to.be.reverted;
    });
  });

  describe("Minting Controls", function() {
    it("owner can disable minting permanently", async function() {
      await swcCoin.disableMinting();
      expect(await swcCoin.mintingEnabled()).to.equal(false);
    });
    it("cannot mint after minting disabled", async function() {
      await swcCoin.disableMinting();
      await expect(swcCoin.mint(addr1.address, ONE_SWC)).to.be.revertedWith("SWC: minting is disabled");
    });
    it("disableMinting cannot be reversed", async function() {
      await swcCoin.disableMinting();
      expect(swcCoin.enableMinting).to.be.undefined;
    });
    it("non-owner cannot disable minting", async function() {
      await expect(swcCoin.connect(addr1).disableMinting()).to.be.reverted;
    });
  });

  describe("View Functions", function() {
    it("getBalance returns correct balance", async function() {
      expect(await swcCoin.getBalance(owner.address)).to.equal(INITIAL_SUPPLY);
    });
    it("getCirculatingSupply matches totalSupply", async function() {
      expect(await swcCoin.getCirculatingSupply()).to.equal(INITIAL_SUPPLY);
    });
    it("getRemainingMintable returns correct value", async function() {
      expect(await swcCoin.getRemainingMintable()).to.equal(MAX_SUPPLY - INITIAL_SUPPLY);
    });
    it("getSupplyStats returns all correct values", async function() {
      const stats = await swcCoin.getSupplyStats();
      expect(stats[0]).to.equal(INITIAL_SUPPLY); // currentSupply
      expect(stats[1]).to.equal(MAX_SUPPLY); // maxSupply
      expect(stats[2]).to.equal(INITIAL_SUPPLY); // totalMinted
      expect(stats[3]).to.equal(0n); // totalBurned
    });
    it("getOwner returns owner address", async function() {
      expect(await swcCoin.getOwner()).to.equal(owner.address);
    });
    it("isMintingEnabled returns true initially", async function() {
      expect(await swcCoin.isMintingEnabled()).to.equal(true);
    });
  });

});
