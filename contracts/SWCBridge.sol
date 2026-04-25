// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/utils/Pausable.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "./SWCCoin.sol";

contract SWCBridge is Ownable, ReentrancyGuard, Pausable {
    struct DepositRecord {
        address depositor;
        uint256 amount;
        uint256 depositDate;
        bool isWithdrawn;
    }

    struct BridgeStats {
        uint256 totalDepositsCount;
        uint256 totalWithdrawalsCount;
        uint256 totalLockedSWC;
        uint256 totalVolumeProcessed;
    }

    SWCCoin public swcCoin;
    BridgeStats public bridgeStats;

    mapping(address => uint256) public depositedAmounts;
    mapping(address => DepositRecord[]) public depositHistory;
    mapping(bytes32 => bool) public processedTransfers;

    uint256 public minimumDeposit;
    uint256 public maximumDeposit;
    bool public bridgeActive;

    event SWCDeposited(
        address indexed depositor,
        uint256 amount,
        uint256 totalDeposited,
        uint256 timestamp
    );

    event SWCWithdrawn(
        address indexed withdrawer,
        uint256 amount,
        uint256 remainingDeposit,
        uint256 timestamp
    );

    event LimitsUpdated(
        uint256 newMinimum,
        uint256 newMaximum,
        uint256 timestamp
    );

    event BridgePaused(
        address indexed pausedBy,
        uint256 timestamp
    );

    event BridgeUnpaused(
        address indexed unpausedBy,
        uint256 timestamp
    );

    event EmergencyWithdrawal(
        address indexed token,
        uint256 amount,
        uint256 timestamp
    );

    constructor(
        address swcCoinAddress,
        address initialOwner
    ) Ownable(initialOwner) {
        require(swcCoinAddress != address(0), "SWCBridge: token zero address");
        require(initialOwner != address(0), "SWCBridge: owner zero address");
        swcCoin = SWCCoin(swcCoinAddress);
        minimumDeposit = 1 * 10**18;
        maximumDeposit = 10000000 * 10**18;
        bridgeActive = true;
    }

    function deposit(uint256 amount) public nonReentrant {
        require(bridgeActive, "SWCBridge: bridge is paused");
        require(amount >= minimumDeposit, "SWCBridge: amount below minimum");
        require(amount <= maximumDeposit, "SWCBridge: amount above maximum");
        require(swcCoin.balanceOf(msg.sender) >= amount, "SWCBridge: insufficient SWC balance");
        require(swcCoin.allowance(msg.sender, address(this)) >= amount, "SWCBridge: insufficient allowance");

        depositedAmounts[msg.sender] += amount;

        DepositRecord memory newRecord = DepositRecord({
            depositor: msg.sender,
            amount: amount,
            depositDate: block.timestamp,
            isWithdrawn: false
        });

        depositHistory[msg.sender].push(newRecord);

        bridgeStats.totalDepositsCount += 1;
        bridgeStats.totalLockedSWC += amount;
        bridgeStats.totalVolumeProcessed += amount;

        swcCoin.transferFrom(msg.sender, address(this), amount);

        emit SWCDeposited(msg.sender, amount, depositedAmounts[msg.sender], block.timestamp);
    }

    function withdraw(uint256 amount) public nonReentrant {
        require(bridgeActive, "SWCBridge: bridge is paused");
        require(amount > 0, "SWCBridge: amount must be positive");
        require(depositedAmounts[msg.sender] >= amount, "SWCBridge: insufficient deposited balance");

        depositedAmounts[msg.sender] -= amount;
        bridgeStats.totalLockedSWC -= amount;
        bridgeStats.totalWithdrawalsCount += 1;
        bridgeStats.totalVolumeProcessed += amount;

        swcCoin.transfer(msg.sender, amount);

        emit SWCWithdrawn(msg.sender, amount, depositedAmounts[msg.sender], block.timestamp);
    }

    function getDepositedAmount(address user) public view returns (uint256) {
        return depositedAmounts[user];
    }

    function getDepositHistory(address user) public view returns (DepositRecord[] memory) {
        return depositHistory[user];
    }

    function getDepositCount(address user) public view returns (uint256) {
        return depositHistory[user].length;
    }

    function getTotalLockedSWC() public view returns (uint256) {
        return bridgeStats.totalLockedSWC;
    }

    function getBridgeStats() public view returns (BridgeStats memory) {
        return bridgeStats;
    }

    function getBridgeBalance() public view returns (uint256) {
        return swcCoin.balanceOf(address(this));
    }

    function updateLimits(uint256 newMinimum, uint256 newMaximum) public onlyOwner {
        require(newMinimum > 0, "SWCBridge: minimum must be positive");
        require(newMaximum > newMinimum, "SWCBridge: maximum must exceed minimum");

        minimumDeposit = newMinimum;
        maximumDeposit = newMaximum;

        emit LimitsUpdated(newMinimum, newMaximum, block.timestamp);
    }

    function pauseBridge() public onlyOwner {
        require(bridgeActive, "SWCBridge: already paused");
        bridgeActive = false;
        emit BridgePaused(msg.sender, block.timestamp);
    }

    function unpauseBridge() public onlyOwner {
        require(!bridgeActive, "SWCBridge: already active");
        bridgeActive = true;
        emit BridgeUnpaused(msg.sender, block.timestamp);
    }

    function isBridgeActive() public view returns (bool) {
        return bridgeActive;
    }

    function emergencyWithdraw(address tokenAddress, uint256 amount) public onlyOwner nonReentrant {
        // ONLY USE IN EMERGENCY
        require(tokenAddress != address(0), "SWCBridge: zero address");
        require(amount > 0, "SWCBridge: amount must be positive");
        IERC20 token = IERC20(tokenAddress);
        token.transfer(owner(), amount);
        emit EmergencyWithdrawal(tokenAddress, amount, block.timestamp);
    }
}
