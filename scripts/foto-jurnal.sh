#!/bin/sh
# Foto kanonik jurnal dan keputusan transaksi satu database: scripts/foto-jurnal.sh <database> <folder-keluaran>
set -e
cd "$(dirname "$0")/.."
set -a; . ./.env; set +a
export MYSQL_PWD="$DATABASE_PASSWORD"
mkdir -p "$2"
q() { mariadb -h "$DATABASE_HOST" -P "$DATABASE_PORT" -u "$DATABASE_USER" -N -B "$1" -e "$2"; }
q "$1" "select j.companyId,j.periode,date(j.tanggal),j.sumber,ifnull(j.sumberId,''),j.uraian,b.akunKode,b.debit,b.kredit,ifnull(b.proyekId,'') from Jurnal j join JurnalBaris b on b.jurnalId=j.id order by 1,2,3,4,5,7,8,9,10,6" > "$2/jurnal.tsv"
q "$1" "select id,ifnull(keputusan,''),ifnull(companyId,''),ifnull(companyStatus,''),ifnull(hutangJenis,''),ifnull(proyekId,'') from Transaksi order by id" > "$2/transaksi.tsv"
q "$1" "select j.companyId,b.akunKode,sum(b.debit-b.kredit) from Jurnal j join JurnalBaris b on b.jurnalId=j.id group by 1,2 order by 1,2" > "$2/saldo.tsv"
q "$1" "select companyId,ifnull(transaksiId,''),nama,harga,umurBulan,sumber from Aset order by 1,2,3,4" > "$2/aset.tsv"
