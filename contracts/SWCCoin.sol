// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/token/ERC20/extensions/ERC20Burnable.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/token/ERC20/extensions/ERC20Permit.sol";

/// @title Swastik Coin (SWC)
/// @notice The native cryptocurrency contract for the Swastik Blockchain on Optimism L2.
/// @dev Implements expandable supply with a hard-cap utilizing OpenZeppelin standard implementations.
contract SWCCoin is ERC20, ERC20Burnable, Ownable, ERC20Permit {
    
    /// @notice The absolute maximum supply of SWC that can ever exist (100 billion).
    uint256 public constant MAX_SUPPLY = 100000000000 * 10 ** 18;
    
    /// @notice Tracks the lifetime total amount of tokens minted.
    uint256 public totalMinted;
    
    /// @notice Tracks the lifetime total amount of tokens burned.
    uint256 public totalBurned;
    
    /// @notice Tracks whether the minting of new tokens is enabled or permanently disabled.
    bool public mintingEnabled = true;

    /// @notice Emitted when new tokens are successfully minted.
    /// @param to The address receiving the newly minted tokens.
    /// @param amount The number of tokens minted.
    /// @param newTotalSupply The updated total supply after minting.
    /// @param timestamp The block timestamp when the mint occurred.
    event TokensMinted(address indexed to, uint256 amount, uint256 newTotalSupply, uint256 timestamp);
    
    /// @notice Emitted when tokens are permanently burned out of supply.
    /// @param from The address whose tokens were burned.
    /// @param amount The number of tokens burned.
    /// @param newTotalSupply The updated total supply after burning.
    /// @param timestamp The block timestamp when the burn occurred.
    event TokensBurned(address indexed from, uint256 amount, uint256 newTotalSupply, uint256 timestamp);
    
    /// @notice Emitted when the contract owner permanently disables minting.
    /// @param finalSupply The final frozen maximum possible total supply in circulation.
    /// @param timestamp The block timestamp when minting was permanently flipped to disabled.
    event MintingDisabled(uint256 finalSupply, uint256 timestamp);

    /// @notice Initializes the smart contract deploying the token.
    /// @dev Mint 1 billion initial supply to the deployment address provided. Sets initial state.
    /// @param initialOwner The address that will hold owner privileges and the initial supply.
    constructor(address initialOwner) 
        ERC20("Swastik Coin", "SWC") 
        Ownable(initialOwner) 
        ERC20Permit("Swastik Coin") 
    {
        require(initialOwner != address(0), "SWC: owner zero address");
        uint256 initialSupply = 1000000000 * 10 ** decimals();
        _mint(initialOwner, initialSupply);
        totalMinted += initialSupply;
        emit TokensMinted(initialOwner, initialSupply, totalSupply(), block.timestamp);
    }

    /// @notice Creates new tokens up to the maximum supply.
    /// @dev Owner access only. Halts if minting is flagged as disabled. 
    /// @param to The receiving address.
    /// @param amount Token amount to mint in wei.
    function mint(address to, uint256 amount) public onlyOwner {
        require(mintingEnabled, "SWC: minting is disabled");
        require(to != address(0), "SWC: mint to zero address");
        require(amount > 0, "SWC: mint amount must be positive");
        require(totalSupply() + amount <= MAX_SUPPLY, "SWC: would exceed maximum supply");

        _mint(to, amount);
        totalMinted += amount;
        emit TokensMinted(to, amount, totalSupply(), block.timestamp);
    }

    /// @notice Destroys your own tokens, subtracting from total supply.
    /// @dev Access is anyone with balance. 
    /// @param amount Amount to be burned in wei.
    function burn(uint256 amount) public override {
        super.burn(amount);
        totalBurned += amount;
        emit TokensBurned(_msgSender(), amount, totalSupply(), block.timestamp);
    }

    /// @notice Destroys tokens from an approved account.
    /// @dev Access requires spender to have sufficient approval from target account. 
    /// @param account Address the tokens will be deducted from.
    /// @param amount Amount to be burned in wei.
    function burnFrom(address account, uint256 amount) public override {
        super.burnFrom(account, amount);
        totalBurned += amount;
        emit TokensBurned(account, amount, totalSupply(), block.timestamp);
    }

    /// @notice Transfers tokens safely over standard ERC-20 mechanisms.
    /// @dev Exclusively blocks 0x transfers and requires positive nonzero transfer amounts.
    /// @param to Destination address.
    /// @param amount Amount to be transferred in wei.
    /// @return Success boolean state.
    function transfer(address to, uint256 amount) public override returns (bool) {
        require(to != address(0), "SWC: transfer to zero address");
        require(amount > 0, "SWC: transfer amount must be positive");
        return super.transfer(to, amount);
    }

    /// @notice Flips the minting capability boolean. This action is absolutely IRREVERSIBLE.
    /// @dev Ensure sufficient final coin reserves before triggering.
    function disableMinting() public onlyOwner {
        require(mintingEnabled, "SWC: minting is already disabled");
        mintingEnabled = false;
        emit MintingDisabled(totalSupply(), block.timestamp);
    }

    /// @notice Checks token balance for a specific wallet address.
    /// @dev Reads from standard mapping logic in core token implementation.
    /// @param wallet Address to be scanned.
    /// @return Current coin holdings of requested wallet.
    function getBalance(address wallet) public view returns (uint256) {
        return balanceOf(wallet);
    }

    /// @notice Retrieves total amounts of minted/active token circulating supply right now.
    /// @dev Just returns core `.totalSupply()` hook natively.
    /// @return Returns token amounts currently flowing around blockchain without burn metrics.
    function getCirculatingSupply() public view returns (uint256) {
        return totalSupply();
    }

    /// @notice Calculates how much supply delta is outstanding before MAX_SUPPLY limit hit.
    /// @dev Simple subtraction mechanism to evaluate expansion runway limit.
    /// @return Remaining space between MAX_SUPPLY tokens and .totalSupply(). Let 0 if MAX capped.
    function getRemainingMintable() public view returns (uint256) {
        return MAX_SUPPLY - totalSupply();
    }

    /// @notice Consolidates token economy stats in one macro multi-variable response vector.
    /// @dev View layer aggregator for front-end dashboards needing synchronous supply metric reads.
    /// @return Current circulating totalSupply, contract MAX_SUPPLY wall, gross totalMinted, and gross totalBurned metric points.
    function getSupplyStats() public view returns (uint256, uint256, uint256, uint256) {
        return (totalSupply(), MAX_SUPPLY, totalMinted, totalBurned);
    }

    /// @notice Fetches current smart contract administration rights holder config.
    /// @dev Resolves native openzeppelin Ownable.sol logic map root ownership target.
    /// @return Configured system governance target owner.
    function getOwner() public view returns (address) {
        return owner();
    }

    /// @notice Evaluates if contract governance permissions actively permit expansion via Mint hooks right now.
    /// @dev Reads global true/false configuration on mint gate logic blocking execution flag.
    /// @return Is active string boolean true=working false=closed permanently.
    function isMintingEnabled() public view returns (bool) {
        return mintingEnabled;
    }
}

// Recompiling for 1 file output
