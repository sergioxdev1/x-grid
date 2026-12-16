import sharp from 'sharp'
const image=await sharp('public/x-grid-logo.png').trim().toBuffer()
for(const [size,name,padding] of [[192,'192',12],[512,'512',32],[180,'apple',14],[512,'maskable',100]]) {
 const mark=await sharp(image).resize(size-padding*2,size-padding*2,{fit:'inside'}).toBuffer()
 await sharp({create:{width:size,height:size,channels:4,background:'#f3f7f4'}}).composite([{input:mark,gravity:'center'}]).png().toFile(`public/x-grid-${name}.png`)
}
