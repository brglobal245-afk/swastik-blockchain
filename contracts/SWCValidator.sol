// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "./SWCCoin.sol";

contract SWCValidator is Ownable, ReentrancyGuard {
    struct ValidatorInfo {
        address validatorAddress;
        string validatorName;
        uint256 joinedDate;
        uint256 totalValidations;
        uint256 totalRewardsEarned;
        bool isActive;
    }

    mapping(address => ValidatorInfo) public validators;
    mapping(address => bool) public isApprovedValidator;
    mapping(bytes32 => bool) public validatedTransactions;
    mapping(bytes32 => address) public txValidator;

    address[] public validatorList;
    SWCCoin public swcCoin;
    uint256 public rewardPerValidation;
    uint256 public totalValidatorsCount;
    uint256 public totalValidationsCount;

    event ValidatorAdded(
        address indexed validator,
        string name,
        uint256 timestamp
    );

    event ValidatorRemoved(
        address indexed validator,
        uint256 timestamp
    );

    event TransactionValidated(
        address indexed validator,
        bytes32 indexed txHash,
        uint256 reward,
        uint256 timestamp
    );

    event RewardUpdated(
        uint256 oldReward,
        uint256 newReward,
        uint256 timestamp
    );

    constructor(address swcCoinAddress, address initialOwner) Ownable(initialOwner) {
        require(swcCoinAddress != address(0), "SWCValidator: token zero address");
        require(initialOwner != address(0), "SWCValidator: owner zero address");
        swcCoin = SWCCoin(swcCoinAddress);
        rewardPerValidation = 1 * 10**18;
    }

    function addValidator(address validatorAddress, string memory validatorName) public onlyOwner {
        require(validatorAddress != address(0), "SWCValidator: zero address");
        require(!isApprovedValidator[validatorAddress], "SWCValidator: already a validator");
        require(bytes(validatorName).length > 0, "SWCValidator: name cannot be empty");

        validators[validatorAddress] = ValidatorInfo({
            validatorAddress: validatorAddress,
            validatorName: validatorName,
            joinedDate: block.timestamp,
            totalValidations: 0,
            totalRewardsEarned: 0,
            isActive: true
        });

        isApprovedValidator[validatorAddress] = true;
        validatorList.push(validatorAddress);
        totalValidatorsCount++;

        emit ValidatorAdded(validatorAddress, validatorName, block.timestamp);
    }

    function removeValidator(address validatorAddress) public onlyOwner {
        require(validatorAddress != address(0), "SWCValidator: zero address");
        require(isApprovedValidator[validatorAddress], "SWCValidator: not a validator");

        isApprovedValidator[validatorAddress] = false;
        validators[validatorAddress].isActive = false;
        totalValidatorsCount--;

        emit ValidatorRemoved(validatorAddress, block.timestamp);
    }

    function validateTransaction(bytes32 transactionHash) public nonReentrant {
        require(isApprovedValidator[msg.sender], "SWCValidator: not approved validator");
        require(validators[msg.sender].isActive, "SWCValidator: validator not active");
        require(!validatedTransactions[transactionHash], "SWCValidator: already validated");

        validatedTransactions[transactionHash] = true;
        txValidator[transactionHash] = msg.sender;
        
        validators[msg.sender].totalValidations++;
        totalValidationsCount++;
        
        uint256 reward = rewardPerValidation;
        validators[msg.sender].totalRewardsEarned += reward;
        
        swcCoin.transfer(msg.sender, reward);

        emit TransactionValidated(msg.sender, transactionHash, reward, block.timestamp);
    }

    function getValidatorInfo(address validatorAddress) public view returns (ValidatorInfo memory) {
        require(validatorAddress != address(0), "SWCValidator: zero address");
        return validators[validatorAddress];
    }

    function isActiveValidator(address account) public view returns (bool) {
        require(account != address(0), "SWCValidator: zero address");
        return isApprovedValidator[account] && validators[account].isActive;
    }

    function getValidatorRewards(address validatorAddress) public view returns (uint256) {
        require(validatorAddress != address(0), "SWCValidator: zero address");
        return validators[validatorAddress].totalRewardsEarned;
    }

    function getAllValidators() public view returns (address[] memory) {
        return validatorList;
    }

    function updateRewardAmount(uint256 newReward) public onlyOwner {
        require(newReward > 0, "SWCValidator: reward must be greater than 0");
        uint256 oldReward = rewardPerValidation;
        rewardPerValidation = newReward;
        emit RewardUpdated(oldReward, newReward, block.timestamp);
    }

    function isTransactionValidated(bytes32 txHash) public view returns (bool) {
        return validatedTransactions[txHash];
    }

    function getTotalValidations() public view returns (uint256) {
        return totalValidationsCount;
    }
}
