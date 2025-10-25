Hex based game

7 pieces
General (Square)
Elite (Triangle)
Standard (circle)

Attributes (1 to 10)
Move
Facing changes
Attack
Defence 
Life
Current life 

It is necessary to maintain additionally position and facing of the unit. The facing should be indicated by a dot in the correct orientation in front of the unit. When current life reaches zero, unit is removed. 

General Move: 5, Facing changes: 1, attack: 6, defence: 8, life: 3
Elite move:6, facing changes: 2, attack 8, defence 4, life 2
Standard: move 8, facing changes: 3, attack 5, defence 5, life 1. 

An Attack is only possible in the front and left and right quadrant of the unit, it is calculated and resolved as follows:

AV = Attack - Enemy defence 

Hit chance = 65% + (Av * 5%) + bonus

Bonus is (cumulative)
Did not move: +2
Attacking from rear left or right quadrants: + 2
Attacking from rear quadrant: +4 
Per adjacent ally surrounding target: +1

If the hit chance is 100% or less, attacks do 1 damage. If the hit change is more than 100%, the hit is automatic and does 2 damage. 

New enemy life = life - damage. 


The game is on a hex area, in a flat top hex. 60x60 area. 


Actions available to a piece upon its activation:
1. “Nothing”: do not move, may turn up to facing changes
2. Attack: attack any of the 3 front facing quadrants (as mentioned at +2 for not moving)
3. Move: move up to movement value, with a facing change allowed once before a 1 hex move takes place, and a facing change allowed on arrival at the last hex desired, up to a maximum of the unit’s facing changes.  
4. Charge: move up to twice the units movement, with one facing change allowed in total, can attack at then end of movement if an enemy is located in one of the front facing hexes. 


The game has 2 players. 

The game has the following steps: 
Game setup:
1. Initiative Randomly select which player starts, this is the P1. 
2. Setup: P1 places any of their units anywhere on the map and selects their facing. The P2 selects only one of their units and places it on the map. This continues alternating until all units are placed. 
3. P1 is allowed ONE total facing change (facing changes 5), allowing any one unit to face in any direction as compensation for placing first. 
4. Game start. 

Game:
The game has a total of 5 turns, in each turn, P1 activates a unit of their choice, chooses one action, resolves it. The P2 chooses one unit and resolves the action. This alternates, until both players have exhausted their units - a unit can be activated only once per turn. If a player runs out of units to activate, their opponent can finish activating their units one after the other. 
The score of each side is the number of life taken from the enemy. 

Board 

The game board is a 60x60 hexagonal playing area. The hexes are oriented Flat-Top up. The top row of the playing area is left aligned, the second row from the top is right aligned, an Odd-R. 

Board layout note: the implementation uses an odd-q (column-offset) vertical layout (not odd-r). In odd-q, columns are staggered; odd columns are offset by half a hex vertically. See flat-top-hex.md for exact conversion formulas.

In the flat-top orientation, the horizontal distance between adjacent hexagon centers is horiz = 3/4 * width = 3/2 * size. The vertical distance is vert = height = sqrt(3) * size = 2 * inradius.

Columns are named col (q). Rows are named row (r). With odd-q (column-offset):
- q = col
- r = row - floor(col/2)
For more on pixel mapping, clicks, neighbors, distance, and rotations, see flat-top-hex.md.

Algorithms:
Compute all algorithms in axial/cube (q,r with implicit s = -q-r). Use the direction indices and formulas in flat-top-hex.md (neighbors, distance, rotations, pixel<->axial, offset conversions).
