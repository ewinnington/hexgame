# Powers System Implementation

## Overview
A comprehensive superpower system has been implemented, allowing each player to select one power before the game begins. This adds strategic depth and variety to gameplay.

## Architecture

### Core Components

#### 1. Power Definitions (`SUPERPOWERS` object)
- Centralized definition of all available powers
- Each power has: `id`, `title`, and `description`
- Easily expandable for future powers

#### 2. Game State Extensions
- `powers`: Tracks selected power for each player (P1/P2)
- `powerUsed`: Tracks usage state for one-time and per-turn powers
- New phase: `powerSelect` (before setup phase)

#### 3. Power Management Methods
- `selectPower(player, powerId)`: Assigns power to player
- `hasPower(player, powerId)`: Checks if player has specific power
- `canUsePower(player, powerId)`: Validates if power can be used
- `usePower(player, powerId)`: Marks power as used
- `resetTurnPowers(player)`: Resets per-turn powers

## Implemented Powers

### 1. None
- **Effect**: No special ability
- **Implementation**: Default option, no code changes needed

### 2. Double Standard
- **Effect**: Once per turn, re-activate a Standard unit
- **Implementation**: 
  - UI button in special powers panel
  - Allows selecting an activated Standard unit
  - Resets `activatedRound` and `performedAction` flags
  - Tracked per-turn in `powerUsed.doubleStandardThisTurn`

### 3. Vampire Elite
- **Effect**: Elite gains life when dealing damage
- **Implementation**:
  - Modified `processDamage()` method
  - Adds +1 life to attacking Elite when damage > 0
  - Life can exceed starting maximum

### 4. Drunk General
- **Effect**: General can rotate to any direction without rotation limits on hold/rotate
- **Implementation**:
  - Modified `applyHoldAction()` function
  - Bypasses rotation limit check for Generals with this power
  - Allows instant rotation to any facing

### 5. Upset
- **Effect**: One-use ability to force opponent to skip their turn
- **Implementation**:
  - UI button in special powers panel
  - Tracked in `powerUsed.upset` (permanent)
  - Forces current player to keep control after activation
  - Button shows but is disabled after use

### 6. Artillery
- **Effect**: General attacks at range 2-4 in front arc, cannot attack adjacent, cannot charge
- **Implementation**:
  - New `getArtilleryTargets()` function for range-based targeting
  - Modified `getFrontTargets()` to check for Artillery power
  - Disabled charge action for Artillery Generals in:
    - `canUseAction()` - UI button disable
    - `handleAction()` - Runtime validation
  - Range check implemented with iterative hex traversal

### 7. Ghost Elites
- **Effect**: Elites can move/charge through allies but cannot stop on their hex
- **Implementation**:
  - Modified `Pathfinder.canEnter()` to return special `'passThrough'` flag
  - Updated `Pathfinder.search()` to handle pass-through hexes
  - Allows movement continuation but prevents stopping on ally hexes
  - Only applies to Elite units

### 8. First Strike
- **Effect**: Once per turn, one Standard unit attacks first if attacked by an enemy in contact
- **Implementation**:
  - Modified `resolveAttack()` function to check for First Strike before normal attack
  - New `shouldUseFirstStrike()` helper function validates:
    - Power is available and not used this turn
    - Defender is a Standard unit
    - Attacker is adjacent (in contact)
  - Defender's counter-attack resolves completely before attacker's damage
  - If attacker is killed by First Strike, normal attack is prevented
  - Tracked per-turn in `powerUsed.firstStrikeThisTurn`
  - Automatically triggered, no UI button needed

## UI Components

### Power Selection Modal
- **Location**: Overlay at game start
- **Features**:
  - Two columns for P1 and P2 selections
  - Card-based interface with title and description
  - Visual feedback for selected powers
  - Confirm button (enabled when both players select)
  - Appears on game reset

### Special Powers Panel
- **Location**: Below unit selection in sidebar
- **Features**:
  - Dynamic visibility (shows only when powers are available)
  - Individual buttons for each usable power
  - Disabled state for used one-time powers
  - Clear visual distinction from standard actions

### Power Display
- **Location**: Phase panel
- **Shows**: Current powers for both players
- **Updates**: After power selection

## Code Quality Features

### Expandability
- Power definitions are data-driven (SUPERPOWERS object)
- Power checks use consistent methods (`hasPower`, `canUsePower`)
- Easy to add new powers by:
  1. Adding to SUPERPOWERS definition
  2. Implementing effect in relevant game logic
  3. Adding UI if needed for active powers

### Clean Integration
- Minimal changes to existing code
- Power effects are clearly marked with comments
- No breaking changes to base game mechanics
- Powers enhance rather than replace core systems

### Maintainability
- Centralized power state management
- Clear separation between passive and active powers
- Consistent naming conventions
- Per-turn vs permanent usage clearly tracked

## Testing Recommendations

1. **Power Selection**: Verify modal appears and confirms correctly
2. **Double Standard**: Test re-activating different Standard units
3. **Vampire Elite**: Confirm life gain and display updates
4. **Drunk General**: Test unrestricted rotation
5. **Upset**: Verify turn skip and one-time usage
6. **Artillery**: Test range 2-4 targeting and charge disable
7. **Ghost Elites**: Verify pass-through movement
8. **First Strike**: 
   - Test Standard unit counter-attacking when attacked by adjacent enemy
   - Verify attacker can be killed before dealing damage
   - Confirm once-per-turn limitation
   - Test that non-Standard units don't trigger it
   - Test that ranged attacks (non-adjacent) don't trigger it
9. **Reset**: Confirm power selection reappears on reset

## Future Enhancements

Potential additions:
- Animation for power activation
- Sound effects for power usage
- Power combinations/synergies
- Additional powers (healing, teleport, etc.)
- AI power selection strategy
- Power balance adjustments based on gameplay data
