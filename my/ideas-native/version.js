/* Service-worker cache for the native Listify copy (my/ideas-native/).
   The on-screen label drops the leading "rg-". This name does not match
   the live rg-myideas-v* caches, and the native worker only deletes its own. */
var RG_MYIDEAS_CACHE = "rg-myideas-native-v2";
