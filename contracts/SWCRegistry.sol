// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/access/Ownable.sol";

contract SWCRegistry is Ownable {
    struct WalletProfile {
        address walletAddress;
        string username;
        string displayName;
        uint256 registrationDate;
        uint256 lastActiveDate;
        uint256 totalTransactions;
        bool isRegistered;
        bool isActive;
        bool isVerified;
    }

    mapping(address => WalletProfile) public profiles;
    mapping(string => address) public usernameToAddress;
    mapping(string => bool) public usernameTaken;

    uint256 public totalRegisteredWallets;
    uint256 public totalActiveWallets;
    uint256 public constant MIN_USERNAME_LENGTH = 3;
    uint256 public constant MAX_USERNAME_LENGTH = 20;

    event WalletRegistered(
        address indexed wallet,
        string username,
        string displayName,
        uint256 timestamp
    );

    event WalletActivity(
        address indexed wallet,
        uint256 newTransactionCount,
        uint256 timestamp
    );

    event ProfileUpdated(
        address indexed wallet,
        string newDisplayName,
        uint256 timestamp
    );

    event WalletVerified(
        address indexed wallet,
        uint256 timestamp
    );

    event WalletDeactivated(
        address indexed wallet,
        uint256 timestamp
    );

    event WalletReactivated(
        address indexed wallet,
        uint256 timestamp
    );

    constructor(address initialOwner) Ownable(initialOwner) {
        require(initialOwner != address(0), "SWCRegistry: owner zero address");
    }

    function registerWallet(string memory username, string memory displayName) public {
        require(!profiles[msg.sender].isRegistered, "SWCRegistry: already registered");
        require(bytes(username).length >= MIN_USERNAME_LENGTH, "SWCRegistry: username too short");
        require(bytes(username).length <= MAX_USERNAME_LENGTH, "SWCRegistry: username too long");
        require(!usernameTaken[username], "SWCRegistry: username already taken");
        
        bytes memory b = bytes(username);
        for(uint i = 0; i < b.length; i++){
            uint8 char = uint8(b[i]);
            require(
                (char >= 97 && char <= 122) || // a-z
                (char >= 48 && char <= 57) ||  // 0-9
                (char == 95),                  // _
                "SWCRegistry: invalid character in username"
            );
        }
        require(bytes(displayName).length > 0, "SWCRegistry: display name required");

        profiles[msg.sender] = WalletProfile({
            walletAddress: msg.sender,
            username: username,
            displayName: displayName,
            registrationDate: block.timestamp,
            lastActiveDate: block.timestamp,
            totalTransactions: 0,
            isRegistered: true,
            isActive: true,
            isVerified: false
        });

        usernameToAddress[username] = msg.sender;
        usernameTaken[username] = true;
        totalRegisteredWallets++;
        totalActiveWallets++;

        emit WalletRegistered(msg.sender, username, displayName, block.timestamp);
    }

    function getProfile(address wallet) public view returns (WalletProfile memory) {
        require(wallet != address(0), "SWCRegistry: zero address");
        require(profiles[wallet].isRegistered, "SWCRegistry: wallet not registered");
        return profiles[wallet];
    }

    function getAddressByUsername(string memory username) public view returns (address) {
        require(usernameTaken[username], "SWCRegistry: username not found");
        return usernameToAddress[username];
    }

    function isWalletRegistered(address wallet) public view returns (bool) {
        require(wallet != address(0), "SWCRegistry: zero address");
        return profiles[wallet].isRegistered;
    }

    function updateLastActive(address wallet) public onlyOwner {
        require(wallet != address(0), "SWCRegistry: zero address");
        require(profiles[wallet].isRegistered, "SWCRegistry: wallet not registered");
        profiles[wallet].lastActiveDate = block.timestamp;
        profiles[wallet].totalTransactions++;
        emit WalletActivity(wallet, profiles[wallet].totalTransactions, block.timestamp);
    }

    function updateDisplayName(string memory newDisplayName) public {
        require(profiles[msg.sender].isRegistered, "SWCRegistry: not registered");
        require(bytes(newDisplayName).length > 0, "SWCRegistry: display name required");
        profiles[msg.sender].displayName = newDisplayName;
        emit ProfileUpdated(msg.sender, newDisplayName, block.timestamp);
    }

    function verifyWallet(address wallet) public onlyOwner {
        require(wallet != address(0), "SWCRegistry: zero address");
        require(profiles[wallet].isRegistered, "SWCRegistry: wallet not registered");
        require(!profiles[wallet].isVerified, "SWCRegistry: already verified");
        profiles[wallet].isVerified = true;
        emit WalletVerified(wallet, block.timestamp);
    }

    function deactivateWallet(address wallet) public onlyOwner {
        require(wallet != address(0), "SWCRegistry: zero address");
        require(profiles[wallet].isRegistered, "SWCRegistry: wallet not registered");
        require(profiles[wallet].isActive, "SWCRegistry: wallet already inactive");
        profiles[wallet].isActive = false;
        totalActiveWallets--;
        emit WalletDeactivated(wallet, block.timestamp);
    }

    function reactivateWallet(address wallet) public onlyOwner {
        require(wallet != address(0), "SWCRegistry: zero address");
        require(profiles[wallet].isRegistered, "SWCRegistry: wallet not registered");
        require(!profiles[wallet].isActive, "SWCRegistry: wallet already active");
        profiles[wallet].isActive = true;
        totalActiveWallets++;
        emit WalletReactivated(wallet, block.timestamp);
    }

    function getTotalWallets() public view returns (uint256) {
        return totalRegisteredWallets;
    }

    function getTotalActiveWallets() public view returns (uint256) {
        return totalActiveWallets;
    }

    function searchUsername(string memory username) public view returns (bool exists, address walletAddress) {
        if (usernameTaken[username]) {
            return (true, usernameToAddress[username]);
        }
        return (false, address(0));
    }

    function getUsernameByAddress(address wallet) public view returns (string memory) {
        require(wallet != address(0), "SWCRegistry: zero address");
        require(profiles[wallet].isRegistered, "SWCRegistry: wallet not registered");
        return profiles[wallet].username;
    }
}
