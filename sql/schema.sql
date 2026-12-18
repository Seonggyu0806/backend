create database if not exists bookdb default character set utf8mb4;
use bookdb;

-- 도서 테이블
create table if not exists book (
    book_id   int not null auto_increment primary key, -- 도서 번호 
    title     varchar(100) not null,                   -- 제목
    author    varchar(30)  not null,                   -- 저자
    publisher varchar(30)  not null,                   -- 출판사
    pub_date  date         not null,                   -- 발행일
    tot_page  int          not null,                   -- 쪽수
    isbn      varchar(15)  not null,                   -- ISBN
    price     int          not null,                   -- 정가
    image     varchar(100) not null                    -- 도서 사진 파일명 
);

-- 도서 리뷰 테이블
create table if not exists book_review (
    review_no int not null auto_increment primary key, -- 리뷰 번호
    writer    varchar(30)  not null,                   -- 작성자
    content   varchar(500) not null,                   -- 리뷰 내용
    book_id   int not null,                            -- 리뷰 대상 도서 
    rating    int not null default 5,                  -- 별점 1~5
    foreign key (book_id) references book(book_id)
);
