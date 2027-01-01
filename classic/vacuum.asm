; VACUUM - collect the dirt, dodge the monster.
; Joystick 0 moves and fires.  P pauses, RETURN or START begins.
;
; OS
ATRACT	= $4d
RTCLOK	= $14
SDMCTL	= $022f
SDLSTL	= $0230
SDLSTH	= $0231
GPRIOR	= $026f
STICK0	= $0278		; bit 0 up, 1 down, 2 left, 3 right; 0 = pushed
STRIG0	= $0284		; 0 = pressed
COLPM0	= $02c0
COLPM1	= $02c1
COLOR0	= $02c4
COLOR1	= $02c5
COLOR2	= $02c6
COLOR3	= $02c7
COLOR4	= $02c8
NOCLIK	= $02db
CH	= $02fc		; last key, $ff = none
; Hardware
HPOSP0	= $d000
HPOSP1	= $d001
HPOSM0	= $d004
HPOSM1	= $d005
SIZEP0	= $d008
SIZEP1	= $d009
SIZEM	= $d00c
GRACTL	= $d01d
CONSOL	= $d01f		; bit 0 = START, 0 = pressed
AUDF1	= $d200
AUDC1	= $d201
AUDF2	= $d202
AUDC2	= $d203
AUDCTL	= $d208
RANDOM	= $d20a
PMBASE	= $d407

; Memory
PMMISS	= $5300
PMPLAY	= $5400
PMMON	= $5500
SCREEN	= $7000		; 40 byte status line, then the level

; Keys
KRETURN	= $0c
KP	= $0a

; Game states
TITLE	= 0
PLAY	= 1
PAUSED	= 2
DYING	= 3
OVER	= 4

; Variables (zero page, free because BASIC is off)
State	= $80
Lives	= $81
Score	= $82		; 3 bytes BCD, low byte first
High	= $85		; 3 bytes BCD
PX	= $88
PY	= $89
Dir	= $8a		; 0 = right, 1 = left
MX	= $8b
MY	= $8c
MAlive	= $8d
MTimer	= $8e		; frames until the monster returns, 0 = never
MSpeed	= $8f		; 256ths of a pixel per frame
MAcc	= $90
MDir	= $91		; direction on a ladder: 0 = up, 1 = down
SOn	= $92		; shot in flight
SX	= $93
SY	= $94
SDir	= $95
DX	= $96		; dirt position
DFloor	= $97		; dirt floor, 0 (top) to 5
Timer	= $98		; death pause
Key	= $99
Fire	= $9a		; 1 on the frame fire is first pressed
OldTrig	= $9b
Moved	= $9c
SfxTime	= $9d
SfxFreq	= $9e
SfxStep	= $9f
SfxCtl	= $a0
Temp	= $a1

FLOOR0	= $36		; PY on the top floor; floors are 32 apart
FLOOR5	= $d6
XMIN	= $32
XMAX	= $c6

	*= $4000

Main:	jsr Init
Loop:	lda RTCLOK		; one frame per screen refresh
Wait:	cmp RTCLOK
	beq Wait
	jsr Frame
	jmp Loop

Init:	cld
	ldx #$a1-$80
	lda #0
Zero:	sta State,x
	dex
	bpl Zero
	lda #1
	sta OldTrig
	lda #$16		; walls and floors
	sta COLOR0
	lda #$2e		; ladders, text brightness
	sta COLOR1
	lda #$52		; status line
	sta COLOR2
	lda #$ff		; dirt and shot
	sta COLOR3
	lda #$84		; background
	sta COLOR4
	lda #$0e		; player
	sta COLPM0
	lda #$38		; monster
	sta COLPM1
	lda #$50
	sta PMBASE
	lda #$11		; players in front, missiles use COLOR3
	sta GPRIOR
	lda #0
	sta SIZEP0
	sta SIZEP1
	sta AUDCTL
	lda #5
	sta SIZEM
	lda #3
	sta GRACTL
	lda #$ff
	sta NOCLIK
	sta CH
	jsr ShowTitle
	jsr Render
	lda #$3e		; single line player/missile DMA
	sta SDMCTL
	rts

ShowTitle:
	lda #<TitleDL
	sta SDLSTL
	lda #>TitleDL
	sta SDLSTH
	rts

; ---------------------------------------------------------------
; One tick of the game
Frame:	lda #0
	sta ATRACT
	sta Moved
	jsr ReadInput
	lda State
	cmp #PLAY
	beq FPlay
	cmp #PAUSED
	beq FPause
	cmp #DYING
	beq FDying
	lda Key			; title or game over
	cmp #KRETURN
	beq FNew
	lda CONSOL
	and #1
	bne FDone
FNew:	jsr NewGame
	jmp FDone
FPlay:	lda Key
	cmp #KP
	bne FRun
	lda #PAUSED
	sta State
	jmp FDone
FRun:	jsr MovePlayer
	jsr Shoot
	jsr MoveShot
	jsr CheckDirt
	jsr Monster
	jsr CheckTouch
	jmp FDone
FPause:	lda Key
	cmp #KP
	bne FDone
	lda #PLAY
	sta State
	jmp FDone
FDying:	dec Timer
	bne FDone
	lda Lives
	bne FAgain
	lda #OVER
	sta State
	jmp FDone
FAgain:	jsr ResetActors
	lda #PLAY
	sta State
FDone:	jsr Sound
	jmp Render

ReadInput:
	lda CH
	ldx #$ff
	stx CH
	and #$3f
	sta Key
	ldx #0
	lda STRIG0
	bne NoPress
	lda OldTrig
	beq NoPress
	ldx #1
NoPress:
	stx Fire
	lda STRIG0
	sta OldTrig
	rts

NewGame:
	ldx #2
	lda #0
ClrSc:	sta Score,x
	dex
	bpl ClrSc
	sta SfxTime
	lda #3
	sta Lives
	lda #110
	sta MSpeed
	lda #5
	sta DFloor
	jsr NewDirt
	jsr ResetActors
	lda #<GameDL
	sta SDLSTL
	lda #>GameDL
	sta SDLSTH
	lda #PLAY
	sta State
	rts

ResetActors:
	lda #$88
	sta PX
	lda #FLOOR5
	sta PY
	lda #0
	sta Dir
	sta SOn
	sta MTimer
	sta MDir
	lda #$50
	sta MX
	lda #FLOOR0
	sta MY
	lda #1
	sta MAlive
	rts

; A = Y position on a floor or ladder -> X = floor (or ladder) number
FloorOf:
	sec
	sbc #FLOOR0
	lsr a
	lsr a
	lsr a
	lsr a
	lsr a
	tax
	rts

; Z set when the Y position in A is level with a floor
OnFloor:
	sec
	sbc #FLOOR0
	and #$1f
	rts

; carry clear when the player is lined up with ladder X
AtLadder:
	lda PX
	sec
	sbc LadderX,x
	clc
	adc #3
	cmp #7
	rts

; ---------------------------------------------------------------
MovePlayer:
	lda STICK0
	and #1
	bne TryDown
	lda PY			; up
	cmp #FLOOR0
	beq TryDown
	jsr OnFloor
	bne GoUp		; already on a ladder
	lda PY
	jsr FloorOf
	dex			; ladder above this floor
	jsr AtLadder
	bcs TryDown
	lda LadderX,x
	sta PX
GoUp:	dec PY
	inc Moved
	rts
TryDown:
	lda STICK0
	and #2
	bne TrySide
	lda PY
	cmp #FLOOR5
	beq TrySide
	jsr OnFloor
	bne GoDown
	lda PY
	jsr FloorOf
	jsr AtLadder
	bcs TrySide
	lda LadderX,x
	sta PX
GoDown:	inc PY
	inc Moved
	rts
TrySide:
	lda PY
	jsr OnFloor
	bne Still		; no stepping off a ladder
	lda STICK0
	and #4
	bne TryRight
	lda #1
	sta Dir
	lda PX
	cmp #XMIN
	beq Still
	dec PX
	inc Moved
	rts
TryRight:
	lda STICK0
	and #8
	bne Still
	lda #0
	sta Dir
	lda PX
	cmp #XMAX
	beq Still
	inc PX
	inc Moved
Still:	rts

; ---------------------------------------------------------------
Shoot:	lda Fire
	beq NoShot
	lda SOn
	bne NoShot
	lda #1
	sta SOn
	lda Dir
	sta SDir
	lda PX
	clc
	adc #2
	sta SX
	lda PY
	clc
	adc #6
	sta SY
	ldx #0
	jsr Sfx
NoShot:	rts

MoveShot:
	lda SOn
	beq ShotEnd
	lda SDir
	bne ShotL
	lda SX
	clc
	adc #3
	sta SX
	cmp #$d0
	bcs ShotOff
	bcc ShotHit
ShotL:	lda SX
	sec
	sbc #3
	sta SX
	cmp #$30
	bcc ShotOff
ShotHit:
	lda MAlive
	beq ShotEnd
	lda SX			; 4 wide shot against 8 wide monster
	sec
	sbc MX
	clc
	adc #3
	cmp #11
	bcs ShotEnd
	lda SY
	sec
	sbc MY
	cmp #14
	bcs ShotEnd
	lda #0
	sta MAlive
	sta SOn
	lda #150
	sta MTimer
	ldx #8
	jsr Sfx
	jsr Faster
	lda #$50
	jmp AddScore
ShotOff:
	lda #0
	sta SOn
ShotEnd:
	rts

; ---------------------------------------------------------------
CheckDirt:
	lda PY
	jsr OnFloor
	bne NoDirt
	lda PY
	jsr FloorOf
	cpx DFloor
	bne NoDirt
	lda PX
	sec
	sbc DX
	clc
	adc #7
	cmp #11
	bcs NoDirt
	ldx #4
	jsr Sfx
	jsr NewDirt
	jsr Faster
	lda #$10
	jmp AddScore
NoDirt:	rts

; put the dirt on a different floor
NewDirt:
	lda RANDOM
	and #7
	cmp #5
	bcc Pick
	sbc #5
Pick:	sec			; 1 to 5 floors further on
	adc DFloor
	cmp #6
	bcc DirtOk
	sbc #6
DirtOk:	sta DFloor
	lda RANDOM
	and #$7f
	clc
	adc #$36
	sta DX
	rts

Faster:	lda MSpeed
	cmp #220
	bcs Fastest
	adc #5
	sta MSpeed
Fastest:
	rts

; add A (BCD) to the score and keep the high score
AddScore:
	sed
	clc
	adc Score
	sta Score
	lda Score+1
	adc #0
	sta Score+1
	lda Score+2
	adc #0
	sta Score+2
	cld
	ldx #2
Cmp1:	lda Score,x
	cmp High,x
	bcc NotHigh
	bne NewHigh
	dex
	bpl Cmp1
NotHigh:
	rts
NewHigh:
	ldx #2
CopyH:	lda Score,x
	sta High,x
	dex
	bpl CopyH
	rts

; ---------------------------------------------------------------
Monster:
	lda MAlive
	bne Alive
	lda MTimer
	beq MDone
	dec MTimer
	bne MDone
	lda PY			; come back far from the player
	jsr FloorOf
	lda #FLOOR0
	cpx #3
	bcs Spawn
	lda #FLOOR5
Spawn:	sta MY
	lda RANDOM
	and #$7f
	clc
	adc #$38
	sta MX
	lda #1
	sta MAlive
MDone:	rts
Alive:	lda MAcc
	clc
	adc MSpeed
	sta MAcc
	bcc MDone
	lda MY
	jsr OnFloor
	bne Climb		; finish the ladder it is on
	lda PY			; floor nearest the player
	clc
	adc #16
	jsr FloorOf
	stx Temp
	lda MY
	jsr FloorOf
	cpx Temp
	beq Chase
	bcc Descend
	dex			; ladder above
	lda #0
	beq Aim
Descend:
	lda #1
Aim:	sta MDir
	lda LadderX,x
	cmp MX
	beq Climb
	bcs MRight
MLeft:	dec MX
	rts
MRight:	inc MX
	rts
Climb:	lda MDir
	bne MDown
	dec MY
	rts
MDown:	inc MY
	rts
Chase:	lda PX
	cmp MX
	beq MDone
	bcs MRight
	bcc MLeft

CheckTouch:
	lda MAlive
	beq Safe
	lda PX
	sec
	sbc MX
	clc
	adc #5
	cmp #11
	bcs Safe
	lda PY
	sec
	sbc MY
	clc
	adc #9
	cmp #19
	bcs Safe
	dec Lives
	lda #DYING
	sta State
	lda #60
	sta Timer
	lda #0
	sta SOn
	ldx #12
	jsr Sfx
Safe:	rts

; ---------------------------------------------------------------
; X = offset into Sounds
Sfx:	lda Sounds,x
	sta SfxFreq
	lda Sounds+1,x
	sta SfxStep
	lda Sounds+2,x
	sta SfxCtl
	lda Sounds+3,x
	sta SfxTime
	rts

Sound:	lda State
	cmp #PAUSED
	beq Quiet
	ldx #0
	lda SfxTime
	beq Ch1
	dec SfxTime
	lda SfxFreq
	sta AUDF1
	clc
	adc SfxStep
	sta SfxFreq
	ldx SfxCtl
Ch1:	stx AUDC1
	ldx #0
	lda Moved
	beq Ch2
	lda #$d9		; motor hum while moving
	sta AUDF2
	ldx #$a2
Ch2:	stx AUDC2
	rts
Quiet:	lda #0
	sta AUDC1
	sta AUDC2
	rts

; ---------------------------------------------------------------
Render:	ldx #0
	txa
Clear:	sta PMMISS,x
	sta PMPLAY,x
	sta PMMON,x
	inx
	bne Clear
	lda State
	bne InGame
	sta HPOSP0
	sta HPOSP1
	sta HPOSM0
	sta HPOSM1
	rts
InGame:	jsr Status
	lda PX
	sta HPOSP0
	ldx PY
	ldy #0
	lda Dir
	bne DrawL
DrawR:	lda PlayR,y
	sta PMPLAY,x
	inx
	iny
	cpy #15
	bne DrawR
	beq DrawM
DrawL:	lda PlayL,y
	sta PMPLAY,x
	inx
	iny
	cpy #15
	bne DrawL
DrawM:	lda #0
	ldx MAlive
	beq HideM
	ldy #0
	lda MX			; two step walk
	eor MY
	and #4
	beq Step
	ldy #15
Step:	ldx MY
	lda #15
	sta Temp
DrawM1:	lda Monst,y
	sta PMMON,x
	inx
	iny
	dec Temp
	bne DrawM1
	lda MX
HideM:	sta HPOSP1

	lda DFloor		; dirt: missile 1
	asl a
	asl a
	asl a
	asl a
	asl a
	clc
	adc #FLOOR0+6
	tax
	ldy #6
DrawD:	lda #$0c
	sta PMMISS,x
	inx
	dey
	bne DrawD
	lda DX
	sta HPOSM1

	lda SOn			; shot: missile 0
	beq HideS
	ldx SY
	ldy #3
DrawS:	lda PMMISS,x
	ora #$03
	sta PMMISS,x
	inx
	dey
	bne DrawS
	lda SX
HideS:	sta HPOSM0
	rts

; ---------------------------------------------------------------
Status:	ldx #PlayText-Texts
	lda State
	cmp #PAUSED
	bne S1
	ldx #PauseText-Texts
S1:	cmp #OVER
	bne S2
	ldx #OverText-Texts
S2:	ldy #0
CopyT:	lda Texts,x
	sta SCREEN,y
	inx
	iny
	cpy #40
	bne CopyT
	lda State
	cmp #PAUSED
	beq SDone
	cmp #OVER
	beq SOver
	ldx #8
	jsr PutScore
	ldx #21
	ldy #2
PutH:	lda High,y
	jsr PutByte
	dey
	bpl PutH
	lda Lives
	ora #$10
	sta SCREEN+35
SDone:	rts
SOver:	ldx #17
PutScore:
	ldy #2
PutS:	lda Score,y
	jsr PutByte
	dey
	bpl PutS
	rts

; write the BCD byte in A as two digits at SCREEN+X
PutByte:
	pha
	lsr a
	lsr a
	lsr a
	lsr a
	ora #$10
	sta SCREEN,x
	inx
	pla
	and #$0f
	ora #$10
	sta SCREEN,x
	inx
	rts

; ---------------------------------------------------------------
LadderX:	.byte $9b,$43,$bb,$9b,$63	; ladder f joins floor f and f+1

; frequency, change per frame, distortion+volume, frames
Sounds:	.byte $20,$06,$a6,8	; shot
	.byte $50,$fa,$a8,10	; dirt
	.byte $30,$08,$28,20	; monster hit
	.byte $30,$04,$a8,50	; death

PlayR:	.byte $00,$38,$08,$08,$38,$38,$38,$38,$38,$38,$38,$0f,$0f,$0f,$00
PlayL:	.byte $00,$1c,$10,$10,$1c,$1c,$1c,$1c,$1c,$1c,$1c,$f0,$f0,$f0,$00
Monst:	.byte $00,$3c,$7e,$ff,$99,$99,$ff,$ff,$e7,$ff,$ff,$7e,$66,$c3,$00
	.byte $00,$3c,$7e,$ff,$99,$99,$ff,$ff,$e7,$ff,$ff,$7e,$24,$66,$00

Texts:
PlayText:  .sbyte "  SCORE 000000  HIGH 000000  LIVES 0    "
PauseText: .sbyte "       PAUSED - PRESS P TO CONTINUE     "
OverText:  .sbyte "GAME OVER  SCORE 000000  PRESS RETURN   "

	*= $6000
TitleText:
	.sbyte "              V A C U U M               "
	.sbyte "  Collect the dirt. Dodge the monster.  "
	.sbyte "       ARROWS ........ move, climb      "
	.sbyte "       SPACE ......... fire             "
	.sbyte "       P ............. pause            "
	.sbyte "         PRESS RETURN TO START          "
TitleDL:
	.byte $70,$70,$70,$70,$70,$70
	.byte $42
	.word TitleText
	.byte $70,$70,$02,$70,$70,$02,$02,$02,$70,$70,$02
	.byte $41
	.word TitleDL

	*= $6500
GameDL:	.byte $70,$70,$70,$42
	.word SCREEN
	.byte $0a,$0a,$0a,$0a,$0a,$0a,$0a,$0a,$0a,$0a,$0a,$0a,$0a,$0a,$0a,$0a
	.byte $0a,$0a,$0a,$0a,$0a,$0a,$0a,$0a,$0a,$0a,$0a,$0a,$0a,$0a,$0a,$0a
	.byte $0a,$0a,$0a,$0a,$0a,$0a,$0a,$0a,$0a,$0a,$0a,$0a,$0a,$0a,$0a,$0a
	.byte $41
	.word GameDL

	*= $02e0		; run address
	.word Main

	*= $7000
Graph:
	.byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
	.byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
	.byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00
	.byte $55,$55,$55,$55,$55,$55,$55,$55,$55,$55,$55,$55,$55,$55,$55,$55
	.byte $55,$55,$55,$55
	.byte $40,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
	.byte $00,$00,$00,$01
	.byte $40,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
	.byte $00,$00,$00,$01
	.byte $40,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
	.byte $00,$00,$00,$01
	.byte $40,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
	.byte $00,$00,$00,$01
	.byte $40,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
	.byte $00,$00,$00,$01
	.byte $40,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
	.byte $00,$00,$00,$01
	.byte $55,$55,$55,$55,$55,$55,$55,$55,$55,$55,$55,$55,$55,$55,$55,$55
	.byte $55,$55,$55,$55
	.byte $40,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$20,$20,$00
	.byte $00,$00,$00,$01
	.byte $40,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$20,$20,$00
	.byte $00,$00,$00,$01
	.byte $40,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$2a,$a0,$00
	.byte $00,$00,$00,$01
	.byte $40,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$20,$20,$00
	.byte $00,$00,$00,$01
	.byte $40,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$20,$20,$00
	.byte $00,$00,$00,$01
	.byte $40,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$2a,$a0,$00
	.byte $00,$00,$00,$01
	.byte $40,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$20,$20,$00
	.byte $00,$00,$00,$01
	.byte $55,$55,$55,$55,$55,$55,$55,$55,$55,$55,$55,$55,$55,$55,$55,$55
	.byte $55,$55,$55,$55
	.byte $40,$00,$20,$20,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
	.byte $00,$00,$00,$01
	.byte $40,$00,$20,$20,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
	.byte $00,$00,$00,$01
	.byte $40,$00,$2a,$a0,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
	.byte $00,$00,$00,$01
	.byte $40,$00,$20,$20,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
	.byte $00,$00,$00,$01
	.byte $40,$00,$20,$20,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
	.byte $00,$00,$00,$01
	.byte $40,$00,$2a,$a0,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
	.byte $00,$00,$00,$01
	.byte $40,$00,$20,$20,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
	.byte $00,$00,$00,$01
	.byte $55,$55,$55,$55,$55,$55,$55,$55,$55,$55,$55,$55,$55,$55,$55,$55
	.byte $55,$55,$55,$55
	.byte $40,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
	.byte $00,$20,$20,$01
	.byte $40,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
	.byte $00,$20,$20,$01
	.byte $40,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
	.byte $00,$2a,$a0,$01
	.byte $40,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
	.byte $00,$20,$20,$01
	.byte $40,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
	.byte $00,$20,$20,$01
	.byte $40,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
	.byte $00,$2a,$a0,$01
	.byte $40,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00
	.byte $00,$20,$20,$01
	.byte $55,$55,$55,$55,$55,$55,$55,$55,$55,$55,$55,$55,$55,$55,$55,$55
	.byte $55,$55,$55,$55
	.byte $40,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$20,$20,$00
	.byte $00,$00,$00,$01
	.byte $40,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$20,$20,$00
	.byte $00,$00,$00,$01
	.byte $40,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$2a,$a0,$00
	.byte $00,$00,$00,$01
	.byte $40,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$20,$20,$00
	.byte $00,$00,$00,$01
	.byte $40,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$20,$20,$00
	.byte $00,$00,$00,$01
	.byte $40,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$2a,$a0,$00
	.byte $00,$00,$00,$01
	.byte $40,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$00,$20,$20,$00
	.byte $00,$00,$00,$01
	.byte $55,$55,$55,$55,$55,$55,$55,$55,$55,$55,$55,$55,$55,$55,$55,$55
	.byte $55,$55,$55,$55
	.byte $40,$00,$00,$00,$00,$00,$20,$20,$00,$00,$00,$00,$00,$00,$00,$00
	.byte $00,$00,$00,$01
	.byte $40,$00,$00,$00,$00,$00,$20,$20,$00,$00,$00,$00,$00,$00,$00,$00
	.byte $00,$00,$00,$01
	.byte $40,$00,$00,$00,$00,$00,$2a,$a0,$00,$00,$00,$00,$00,$00,$00,$00
	.byte $00,$00,$00,$01
	.byte $40,$00,$00,$00,$00,$00,$20,$20,$00,$00,$00,$00,$00,$00,$00,$00
	.byte $00,$00,$00,$01
	.byte $40,$00,$00,$00,$00,$00,$20,$20,$00,$00,$00,$00,$00,$00,$00,$00
	.byte $00,$00,$00,$01
	.byte $40,$00,$00,$00,$00,$00,$2a,$a0,$00,$00,$00,$00,$00,$00,$00,$00
	.byte $00,$00,$00,$01
	.byte $40,$00,$00,$00,$00,$00,$20,$20,$00,$00,$00,$00,$00,$00,$00,$00
	.byte $00,$00,$00,$01
	.byte $55,$55,$55,$55,$55,$55,$55,$55,$55,$55,$55,$55,$55,$55,$55,$55
	.byte $55,$55,$55,$55


	




