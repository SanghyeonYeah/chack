-- 저장소 잠그기. 앱 검사(매직 넘버)랑 별개로 버킷에서도 막음
-- content-type 이 image/* 로 고정되니 확장자 속여 올려도 브라우저가 HTML·스크립트로 안 돌림
update storage.buckets
   set allowed_mime_types = array['image/jpeg'],          -- 사용자 사진은 브라우저에서 JPG 로 다시 그려서 올림
       file_size_limit = 5242880                           -- 5MB (API 의 MAX_BYTES 와 같게)
 where id = 'photos';

update storage.buckets
   set allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'],
       file_size_limit = 10485760
 where id = 'media';
