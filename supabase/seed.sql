-- Randomisation axes. Add rows here rather than editing prompt code.
insert into presets (axis, label, fragment, weight) values
('pose','Mid-stride walk','full-body, mid-stride walking toward camera, weight on the front foot, both shoes clearly visible',3),
('pose','Stair step','stepping down a concrete stair, side profile, trailing shoe angled to show the outsole',2),
('pose','Seated laces','seated on a low ledge, forearms on knees, both shoes flat and frontal to camera',2),
('pose','Pivot turn','mid pivot, torso turned away, one shoe planted and one on toe-box',2),
('pose','Crouch','athletic crouch, low camera, shoes filling the lower third of the frame',1),
('pose','Kerb balance','standing on a kerb edge, heels overhanging, profile view of both shoes',1),

('scene','Loading bay','empty concrete loading bay, overcast daylight, muted grey walls',3),
('scene','Rooftop','open rooftop at blue hour, distant skyline soft and out of focus',2),
('scene','Studio cyc','seamless light-grey studio cyclorama, clean shadow under the feet',3),
('scene','Wet street','wet asphalt after rain, low reflections, evening street lighting',2),
('scene','Track','red running track, painted lane lines, harsh midday sun',1),
('scene','Underpass','concrete underpass, hard directional daylight from one end',1),

('wardrobe','Cropped denim','straight-leg cropped denim and a plain heavyweight tee, hem sitting above the ankle',3),
('wardrobe','Technical black','black technical trousers with a matte shell jacket, cuffs tapered clear of the shoe',2),
('wardrobe','Athletic shorts','mid-thigh athletic shorts and crew socks',2),
('wardrobe','Wide trouser','wide-leg neutral trouser, cuff breaking just above the laces',2),
('wardrobe','Layered knit','oversized knit over relaxed chinos, ankles visible',1),

('lighting','Soft overcast','soft even overcast light, gentle contrast, no colour cast',3),
('lighting','Hard sun','hard directional sunlight, defined shadow edges',2),
('lighting','Studio strip','large strip softbox from camera left, subtle falloff',2),
('lighting','Golden hour','low warm sun, long shadows across the ground',1),

('camera','35mm eye level','35mm lens, eye level, natural perspective',2),
('camera','50mm low','50mm lens, low camera near ground, slight upward tilt',3),
('camera','85mm compressed','85mm lens, compressed background, shallow depth of field',2),
('camera','Wide 24mm','24mm lens, full body in frame, mild edge distortion',1),

('model','Adult male, medium build','adult male model, medium athletic build, neutral expression',2),
('model','Adult female, tall','adult female model, tall, relaxed posture',2),
('model','Adult male, slim','adult male model, slim build, casual stance',2),
('model','Adult female, athletic','adult female model, athletic build, confident stance',2);
