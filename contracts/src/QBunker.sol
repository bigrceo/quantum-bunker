// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

interface IERC20Min {
    function balanceOf(address) external view returns (uint256);
    function allowance(address, address) external view returns (uint256);
    function approve(address, uint256) external returns (bool);
    function transferFrom(address, address, uint256) external returns (bool);
}

interface IQVault {
    function depositToken(bytes32 vaultId, address token, uint256 amount) external;
}

/// @title QBunker - on-chain auto-bunker (quantum canary + pre-armed escape).
/// @notice `canary` is an EOA whose private key was destroyed; it only ever
/// receives ETH. If its balance ever drops below the recorded baseline,
/// someone derived the key (ECDSA is broken): `canaryDead()` flips to true and
/// anyone can `fire()` every armed user's escape, moving their pre-approved
/// ERC-20 (tokenized stocks, WETH) into their hash-locked QVault.
/// This replaces the Solana pre-signed-nonce escape that injected wallets
/// cannot produce.
contract QBunker {
    struct Escape {
        bytes32 vaultId;
        address[] tokens;
        uint64 armedAt;
    }

    address public immutable canary;
    IQVault public immutable qvault;
    uint256 public baseline;
    uint256 public armedCount;

    mapping(address user => Escape) private _escapes;

    event BaselineRefreshed(uint256 baseline);
    event Armed(address indexed user, bytes32 indexed vaultId, address[] tokens);
    event Disarmed(address indexed user);
    event Fired(address indexed user, address indexed token, uint256 amount);
    event Escaped(address indexed user, bytes32 indexed vaultId);

    error CanaryAlive();
    error BaselineLower();
    error NotArmed();
    error ZeroVault();

    constructor(address canary_, address payable qvault_) {
        canary = canary_;
        qvault = IQVault(qvault_);
        baseline = canary_.balance;
    }

    // ---------------------------------------------------------------- canary

    /// @notice Anyone may raise the baseline to the current balance (never lower it).
    function refreshBaseline() external {
        uint256 b = canary.balance;
        if (b < baseline) revert BaselineLower();
        baseline = b;
        emit BaselineRefreshed(b);
    }

    /// @notice True once ETH has left the canary: its key has been derived.
    function canaryDead() public view returns (bool) {
        return canary.balance < baseline;
    }

    // ---------------------------------------------------------------- arming

    /// @notice Record the escape intent: destination vault + tokens to evacuate.
    /// The user approves this contract for each token in their wallet.
    function arm(bytes32 vaultId, address[] calldata tokens) external {
        if (vaultId == bytes32(0)) revert ZeroVault();
        Escape storage e = _escapes[msg.sender];
        if (e.armedAt == 0) ++armedCount;
        e.vaultId = vaultId;
        e.tokens = tokens;
        e.armedAt = uint64(block.timestamp);
        emit Armed(msg.sender, vaultId, tokens);
    }

    function disarm() external {
        Escape storage e = _escapes[msg.sender];
        if (e.armedAt == 0) revert NotArmed();
        delete _escapes[msg.sender];
        --armedCount;
        emit Disarmed(msg.sender);
    }

    function escapeOf(address user) external view returns (bytes32 vaultId, address[] memory tokens, uint64 armedAt) {
        Escape storage e = _escapes[user];
        return (e.vaultId, e.tokens, e.armedAt);
    }

    // ---------------------------------------------------------------- firing

    /// @notice Execute `user`'s escape. Anyone can call, only once the canary is dead.
    function fire(address user) public {
        if (!canaryDead()) revert CanaryAlive();
        Escape storage e = _escapes[user];
        if (e.armedAt == 0) revert NotArmed();
        _evacuate(user, e.vaultId, e.tokens);
    }

    function fireMany(address[] calldata users) external {
        for (uint256 i; i < users.length; ++i) fire(users[i]);
    }

    /// @notice Bunker mode: evacuate msg.sender's tokens right now, no canary needed.
    /// (ETH goes through QVault.deposit directly from the UI.)
    function bunkerNow(bytes32 vaultId, address[] calldata tokens) external {
        if (vaultId == bytes32(0)) revert ZeroVault();
        _evacuate(msg.sender, vaultId, tokens);
    }

    function _evacuate(address user, bytes32 vaultId, address[] memory tokens) internal {
        for (uint256 i; i < tokens.length; ++i) {
            address t = tokens[i];
            uint256 amount = _pullable(user, t);
            if (amount == 0) continue;
            try this.pullAndDeposit(user, t, vaultId, amount) {
                emit Fired(user, t, amount);
            } catch {}
        }
        emit Escaped(user, vaultId);
    }

    /// @dev External so a single token failure can be caught; self-call only.
    function pullAndDeposit(address user, address token, bytes32 vaultId, uint256 amount) external {
        require(msg.sender == address(this));
        require(IERC20Min(token).transferFrom(user, address(this), amount));
        require(IERC20Min(token).approve(address(qvault), amount));
        qvault.depositToken(vaultId, token, amount);
    }

    function _pullable(address user, address t) internal view returns (uint256) {
        (bool ok1, bytes memory b) = t.staticcall(abi.encodeWithSelector(IERC20Min.balanceOf.selector, user));
        (bool ok2, bytes memory a) = t.staticcall(abi.encodeWithSelector(IERC20Min.allowance.selector, user, address(this)));
        if (!ok1 || !ok2 || b.length < 32 || a.length < 32) return 0;
        uint256 bal = abi.decode(b, (uint256));
        uint256 al = abi.decode(a, (uint256));
        return bal < al ? bal : al;
    }
}
